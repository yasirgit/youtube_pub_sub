import request from 'supertest';
import { HttpServer } from '../../src/interfaces/http/server';
import { InMemoryEventBus } from '../../src/infrastructure/bus/inMemoryBus';
import { InMemorySubscriptionRepository, InMemoryVideoRepository, InMemoryChannelRepository, InMemoryUserRepository } from '../../src/infrastructure/repos/inMemory';
import { InMemoryIdempotencyStore } from '../../src/infrastructure/idempotency/idempotencyStore';
import { UploadService } from '../../src/application/uploadService';
import { SubscriptionService } from '../../src/application/subscriptionService';
import { DeliveryService } from '../../src/application/deliveryService';
import { createUser, createChannel } from '../../src/domain/models';

describe('HTTP Endpoints Integration', () => {
  let httpServer: HttpServer;
  let app: any;

  beforeEach(async () => {
    // Initialize all dependencies
    const eventBus = new InMemoryEventBus();
    const subscriptionRepo = new InMemorySubscriptionRepository();
    const videoRepo = new InMemoryVideoRepository();
    const channelRepo = new InMemoryChannelRepository();
    const userRepo = new InMemoryUserRepository();
    const idempotencyStore = new InMemoryIdempotencyStore();

    const uploadService = new UploadService(videoRepo, channelRepo, eventBus);
    const subscriptionService = new SubscriptionService(subscriptionRepo, userRepo, channelRepo);
    const deliveryService = new DeliveryService(eventBus, idempotencyStore);

    // Create channel and user for testing
    const channel = createChannel('test-channel', 'Test Channel', 'Test Description', 'creator-1');
    await channelRepo.create(channel);

    const user = createUser('test-user', 'testuser', 'test@example.com');
    await userRepo.create(user);

    httpServer = new HttpServer({
      uploadService,
      subscriptionService,
      deliveryService,
    });

    app = httpServer.getApp();
  });

  describe('GET /health', () => {
    it('should return 200 OK with status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual({
        status: 'ok',
        timestamp: expect.any(String),
      });
    });
  });

  describe('GET /metrics', () => {
    it('should return 200 OK with delivery metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.body).toEqual({
        sent: expect.any(Number),
        failed: expect.any(Number),
        inflight: expect.any(Number),
        queued: expect.any(Number),
      });
    });
  });

  describe('POST /channels/:channelId/subscribe', () => {
    it('should return 204 when subscription is successful', async () => {
      await request(app)
        .post('/channels/test-channel/subscribe')
        .send({ userId: 'test-user' })
        .expect(204);
    });

    it('should return 400 when userId is missing', async () => {
      const response = await request(app)
        .post('/channels/test-channel/subscribe')
        .send({})
        .expect(400);

      expect(response.body).toEqual({
        error: 'userId is required',
      });
    });

    it('should return 404 when channel does not exist', async () => {
      const response = await request(app)
        .post('/channels/non-existent/subscribe')
        .send({ userId: 'test-user' })
        .expect(404);

      expect(response.body.error).toContain('not found');
    });

    it('should return 404 when user does not exist', async () => {
      const response = await request(app)
        .post('/channels/test-channel/subscribe')
        .send({ userId: 'non-existent-user' })
        .expect(404);

      expect(response.body.error).toContain('not found');
    });
  });

  describe('POST /channels/:channelId/videos', () => {
    it('should return 201 when video upload is successful', async () => {
      const response = await request(app)
        .post('/channels/test-channel/videos')
        .send({
          title: 'Test Video',
          description: 'Test Description',
          duration: 120,
        })
        .expect(201);

      expect(response.body).toEqual({
        videoId: expect.stringMatching(/^video_\d+_[a-z0-9]+$/),
        title: 'Test Video',
        channelId: 'test-channel',
      });
    });

    it('should return 400 when title is missing', async () => {
      const response = await request(app)
        .post('/channels/test-channel/videos')
        .send({
          description: 'Test Description',
          duration: 120,
        })
        .expect(400);

      expect(response.body).toEqual({
        error: 'title is required',
      });
    });

    it('should return 404 when channel does not exist', async () => {
      const response = await request(app)
        .post('/channels/non-existent/videos')
        .send({
          title: 'Test Video',
          description: 'Test Description',
        })
        .expect(404);

      expect(response.body.error).toContain('not found');
    });
  });

  describe('404 handling', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/unknown-route')
        .expect(404);

      expect(response.body).toEqual({
        error: 'Not found',
      });
    });
  });
});
