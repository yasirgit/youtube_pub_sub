import type { EventBus } from '../infrastructure/bus/eventBus.js';
import type { VideoRepository, ChannelRepository } from '../infrastructure/repos/interfaces.js';

import { createVideo } from '../domain/models.js';
import { createVideoUploadedEvent } from '../domain/events.js';
import { logger } from '../config/logger.js';

export interface UploadVideoRequest {
  title: string;
  description: string;
  channelId: string;
  duration?: number;
}

export interface UploadVideoResponse {
  videoId: string;
  title: string;
  channelId: string;
}

export class UploadService {
  constructor(
    private videoRepo: VideoRepository,
    private channelRepo: ChannelRepository,
    private eventBus: EventBus,
  ) {}

  async uploadVideo(request: UploadVideoRequest): Promise<UploadVideoResponse> {
    const logger = this.logger.child({ channelId: request.channelId, title: request.title });

    // Verify channel exists
    const channel = await this.channelRepo.findById(request.channelId);
    if (!channel) {
      throw new Error(`Channel not found: ${request.channelId}`);
    }

    // Generate video ID
    const videoId = this.generateVideoId();

    // Create video entity
    const video = createVideo(
      videoId,
      request.title,
      request.description,
      request.channelId,
      request.duration,
    );

    try {
      // Persist video (simulate database transaction)
      await this.videoRepo.create(video);
      logger.info({ videoId }, 'Video persisted successfully');

      // Publish event (this would be in the outbox in real implementation)
      const event = createVideoUploadedEvent(
        request.channelId,
        videoId,
        request.title,
      );

      await this.eventBus.publish('VideoUploaded', event);
      logger.info({ videoId, eventId: event.id }, 'VideoUploaded event published');

      return {
        videoId,
        title: request.title,
        channelId: request.channelId,
      };
    } catch (error) {
      logger.error({ videoId, error: error instanceof Error ? error.message : String(error) }, 'Failed to upload video');
      throw error;
    }
  }

  private generateVideoId(): string {
    return `video_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private get logger() {
    return logger.child({ service: 'UploadService' });
  }
}
