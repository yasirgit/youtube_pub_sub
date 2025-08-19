import { InMemoryEventBus } from '../../src/infrastructure/bus/inMemoryBus';
import { InMemorySubscriptionRepository, InMemoryVideoRepository, InMemoryChannelRepository, InMemoryUserRepository } from '../../src/infrastructure/repos/inMemory';
import { InMemoryIdempotencyStore } from '../../src/infrastructure/idempotency/idempotencyStore';
import { UploadService } from '../../src/application/uploadService';
import { SubscriptionService } from '../../src/application/subscriptionService';
import { NotificationOrchestrator } from '../../src/application/notificationOrchestrator';
import { DeliveryService } from '../../src/application/deliveryService';
import { createUser, createChannel } from '../../src/domain/models';

describe('Notification Flow Integration', () => {
  let eventBus: InMemoryEventBus;
  let subscriptionRepo: InMemorySubscriptionRepository;
  let videoRepo: InMemoryVideoRepository;
  let channelRepo: InMemoryChannelRepository;
  let userRepo: InMemoryUserRepository;
  let idempotencyStore: InMemoryIdempotencyStore;
  let uploadService: UploadService;
  let subscriptionService: SubscriptionService;

  let deliveryService: DeliveryService;

  beforeEach(() => {
    eventBus = new InMemoryEventBus();
    subscriptionRepo = new InMemorySubscriptionRepository();
    videoRepo = new InMemoryVideoRepository();
    channelRepo = new InMemoryChannelRepository();
    userRepo = new InMemoryUserRepository();
    idempotencyStore = new InMemoryIdempotencyStore();

    uploadService = new UploadService(videoRepo, channelRepo, eventBus);
    subscriptionService = new SubscriptionService(subscriptionRepo, userRepo, channelRepo);
    new NotificationOrchestrator(eventBus, subscriptionRepo);
    deliveryService = new DeliveryService(eventBus, idempotencyStore);
  });

  describe('Complete notification flow', () => {
    it('should fan out notifications to all subscribers when video is uploaded', async () => {
      // Arrange - Create channel and users
      const channel = createChannel('channel-1', 'Test Channel', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const users = [
        createUser('user-1', 'user1', 'user1@example.com'),
        createUser('user-2', 'user2', 'user2@example.com'),
        createUser('user-3', 'user3', 'user3@example.com'),
      ];

      for (const user of users) {
        await userRepo.create(user);
        await subscriptionService.subscribe({
          userId: user.id,
          channelId: channel.id,
        });
      }

      // Act - Upload video
      await uploadService.uploadVideo({
        title: 'Integration Test Video',
        description: 'Testing the complete flow',
        channelId: channel.id,
      });

      // Assert - Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 500));

      // Verify notifications were sent
      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBe(3);
      expect(metrics.queued).toBe(0);
      expect(metrics.inflight).toBe(0);
    });

    it('should handle idempotency correctly', async () => {
      // Arrange
      const channel = createChannel('channel-2', 'Test Channel 2', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const user = createUser('user-4', 'user4', 'user4@example.com');
      await userRepo.create(user);
      await subscriptionService.subscribe({
        userId: user.id,
        channelId: channel.id,
      });

      // Act - Upload video twice (simulating duplicate events)
      const uploadResult1 = await uploadService.uploadVideo({
        title: 'Duplicate Test Video',
        description: 'Testing idempotency',
        channelId: channel.id,
      });

      // Simulate duplicate event
      const duplicateEvent = {
        id: 'duplicate-event',
        type: 'VideoUploaded' as const,
        channelId: channel.id,
        videoId: uploadResult1.videoId,
        title: 'Duplicate Test Video',
        occurredAt: new Date(),
        version: '1.0',
      };

      await eventBus.publish('VideoUploaded', duplicateEvent);

      // Assert - Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 500));

      // Verify only one notification was sent (idempotency)
      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBe(1);
    });

    it('should retry failed notifications', async () => {
      // Arrange
      const channel = createChannel('channel-3', 'Test Channel 3', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const user = createUser('user-5', 'user5', 'user5@example.com');
      await userRepo.create(user);
      await subscriptionService.subscribe({
        userId: user.id,
        channelId: channel.id,
      });

      // Mock delivery to fail first, then succeed
      let attemptCount = 0;
      jest.spyOn(deliveryService as any, 'deliverNotification').mockImplementation(async () => {
        attemptCount++;
        return attemptCount > 1; // Fail first attempt, succeed on retry
      });

      // Act - Upload video
      await uploadService.uploadVideo({
        title: 'Retry Test Video',
        description: 'Testing retry mechanism',
        channelId: channel.id,
      });

      // Assert - Wait for async processing and retry
      await new Promise(resolve => setTimeout(resolve, 1000));

      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBe(1);
      expect(attemptCount).toBe(2);
    });
  });

  describe('Fan-out performance', () => {
    it('should handle large numbers of subscribers efficiently', async () => {
      // Arrange - Create many subscribers
      const channel = createChannel('channel-4', 'Performance Test Channel', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const subscriberCount = 100;
      const users = [];

      for (let i = 0; i < subscriberCount; i++) {
        const user = createUser(`perf-user-${i}`, `perfuser${i}`, `perfuser${i}@example.com`);
        users.push(user);
        await userRepo.create(user);
        await subscriptionService.subscribe({
          userId: user.id,
          channelId: channel.id,
        });
      }

      const startTime = Date.now();

      // Act - Upload video
      await uploadService.uploadVideo({
        title: 'Performance Test Video',
        description: 'Testing fan-out performance',
        channelId: channel.id,
      });

      // Assert - Wait for processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBe(subscriberCount);
      expect(processingTime).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });
});
