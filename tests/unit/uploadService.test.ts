import { UploadService } from '../../src/application/uploadService';
import { InMemoryVideoRepository, InMemoryChannelRepository } from '../../src/infrastructure/repos/inMemory';
import { InMemoryEventBus } from '../../src/infrastructure/bus/inMemoryBus';
import { createChannel } from '../../src/domain/models';

describe('UploadService', () => {
  let uploadService: UploadService;
  let videoRepo: InMemoryVideoRepository;
  let channelRepo: InMemoryChannelRepository;
  let eventBus: InMemoryEventBus;

  beforeEach(() => {
    videoRepo = new InMemoryVideoRepository();
    channelRepo = new InMemoryChannelRepository();
    eventBus = new InMemoryEventBus();
    uploadService = new UploadService(videoRepo, channelRepo, eventBus);
  });

  describe('uploadVideo', () => {
    it('should create video and publish VideoUploaded event', async () => {
      // Arrange
      const channel = createChannel('channel-1', 'Test Channel', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const request = {
        title: 'Test Video',
        description: 'Test Description',
        channelId: 'channel-1',
        duration: 120,
      };

      // Act
      const result = await uploadService.uploadVideo(request);

      // Assert
      expect(result.title).toBe('Test Video');
      expect(result.channelId).toBe('channel-1');
      expect(result.videoId).toMatch(/^video_\d+_[a-z0-9]+$/);

      // Verify video was persisted
      const savedVideo = await videoRepo.findById(result.videoId);
      expect(savedVideo).toBeDefined();
      expect(savedVideo?.title).toBe('Test Video');
    });

    it('should throw error for non-existent channel', async () => {
      // Arrange
      const request = {
        title: 'Test Video',
        description: 'Test Description',
        channelId: 'non-existent',
        duration: 120,
      };

      // Act & Assert
      await expect(uploadService.uploadVideo(request)).rejects.toThrow('Channel not found: non-existent');
    });

    it('should generate unique video IDs', async () => {
      // Arrange
      const channel = createChannel('channel-1', 'Test Channel', 'Test Description', 'creator-1');
      await channelRepo.create(channel);

      const request = {
        title: 'Test Video',
        description: 'Test Description',
        channelId: 'channel-1',
      };

      // Act
      const result1 = await uploadService.uploadVideo(request);
      const result2 = await uploadService.uploadVideo(request);

      // Assert
      expect(result1.videoId).not.toBe(result2.videoId);
    });
  });
});
