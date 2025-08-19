import { DeliveryService } from '../../src/application/deliveryService';
import { InMemoryEventBus } from '../../src/infrastructure/bus/inMemoryBus';
import { InMemoryIdempotencyStore } from '../../src/infrastructure/idempotency/idempotencyStore';
import { createNotifySubscriberEvent } from '../../src/domain/events';

describe('DeliveryService', () => {
  let deliveryService: DeliveryService;
  let eventBus: InMemoryEventBus;
  let idempotencyStore: InMemoryIdempotencyStore;

  beforeEach(() => {
    eventBus = new InMemoryEventBus();
    idempotencyStore = new InMemoryIdempotencyStore();
    deliveryService = new DeliveryService(eventBus, idempotencyStore);
  });

  describe('idempotency', () => {
    it('should skip processing if notification already processed', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video');
      await idempotencyStore.markProcessed(event.idempotencyKey);

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBe(0);
      expect(metrics.failed).toBe(0);
    });

    it('should process notification if not previously processed', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video');

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      // Wait for async processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBeGreaterThan(0);
    });
  });

  describe('retries', () => {
    it('should retry failed notifications with exponential backoff', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video', 1);

      // Mock delivery to always fail
      jest.spyOn(deliveryService as any, 'deliverNotification').mockResolvedValue(false);

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      // Wait for retry scheduling
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const metrics = deliveryService.getMetrics();
      expect(metrics.queued).toBeGreaterThan(0);
    });

    it('should mark as failed after max retries', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video', 3);

      // Mock delivery to always fail
      jest.spyOn(deliveryService as any, 'deliverNotification').mockResolvedValue(false);

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const metrics = deliveryService.getMetrics();
      expect(metrics.failed).toBeGreaterThan(0);
    });
  });

  describe('metrics', () => {
    it('should track sent notifications', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video');

      // Mock delivery to always succeed
      jest.spyOn(deliveryService as any, 'deliverNotification').mockResolvedValue(true);

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const metrics = deliveryService.getMetrics();
      expect(metrics.sent).toBeGreaterThan(0);
      expect(metrics.inflight).toBe(0);
    });

    it('should track queued notifications', async () => {
      // Arrange
      const event = createNotifySubscriberEvent('user-1', 'channel-1', 'video-1', 'Test Video');

      // Act
      await deliveryService['handleNotifySubscriber'](event);

      // Assert
      const metrics = deliveryService.getMetrics();
      expect(metrics.queued).toBeGreaterThan(0);
    });
  });

  describe('retry delay calculation', () => {
    it('should calculate exponential backoff with jitter', () => {
      const delay1 = deliveryService['calculateRetryDelay'](1);
      const delay2 = deliveryService['calculateRetryDelay'](2);
      const delay3 = deliveryService['calculateRetryDelay'](3);

      expect(delay1).toBeGreaterThan(0);
      expect(delay2).toBeGreaterThan(delay1);
      expect(delay3).toBeGreaterThan(delay2);
      expect(delay3).toBeLessThanOrEqual(30000); // Max cap
    });
  });
});
