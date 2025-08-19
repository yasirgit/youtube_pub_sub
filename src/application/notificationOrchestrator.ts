import type { EventBus } from '../infrastructure/bus/eventBus.js';
import type { SubscriptionRepository } from '../infrastructure/repos/interfaces.js';
import type { VideoUploadedEvent } from '../domain/events.js';
import { createNotifySubscriberEvent } from '../domain/events.js';
import { logger } from '../config/logger.js';
import { config } from '../config/index.js';

export class NotificationOrchestrator {
  private processing = false;
  private queue: VideoUploadedEvent[] = [];

  constructor(
    private eventBus: EventBus,
    private subscriptionRepo: SubscriptionRepository,
  ) {
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.eventBus.subscribe('VideoUploaded', this.handleVideoUploaded.bind(this));
  }

  private async handleVideoUploaded(event: VideoUploadedEvent): Promise<void> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      channelId: event.channelId, 
      videoId: event.videoId 
    });

    logger.info('Processing VideoUploaded event');

    // Add to processing queue
    this.queue.push(event);

    // Process queue if not already processing
    if (!this.processing) {
      this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;


    try {
      while (this.queue.length > 0) {
        const event = this.queue.shift()!;
        await this.processVideoUploaded(event);
      }
    } finally {
      this.processing = false;
      
      // Process any new events that arrived while processing
      if (this.queue.length > 0) {
        setImmediate(() => this.processQueue());
      }
    }
  }

  private async processVideoUploaded(event: VideoUploadedEvent): Promise<void> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      channelId: event.channelId, 
      videoId: event.videoId 
    });

    try {
      // Get all subscribers for the channel
      const subscribers = await this.subscriptionRepo.findByChannelId(event.channelId);
      logger.info({ subscriberCount: subscribers.length }, 'Found subscribers for channel');

      if (subscribers.length === 0) {
        logger.info('No subscribers found, skipping notification fan-out');
        return;
      }

      // Fan out notifications in batches to avoid blocking
      const batchSize = config.delivery.concurrency;
      const batches = this.chunkArray(subscribers, batchSize);

      logger.info({ 
        totalSubscribers: subscribers.length, 
        batchCount: batches.length, 
        batchSize 
      }, 'Starting notification fan-out');

      for (let i = 0; i < batches.length; i++) {
        const batch = batches[i];
        if (batch) {
          logger.debug({ batchIndex: i, batchSize: batch.length }, 'Processing batch');

          // Process batch concurrently
          const promises = batch.map((subscriber) =>
            this.createNotifySubscriberEvent(event, subscriber.userId),
          );

                  await Promise.allSettled(promises);

          // Small delay between batches to prevent overwhelming the system
          if (i < batches.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
        }
      }

      logger.info({ 
        eventId: event.id, 
        totalSubscribers: subscribers.length 
      }, 'Notification fan-out completed');
    } catch (error) {
      logger.error({ 
        eventId: event.id, 
        error: error instanceof Error ? error.message : String(error) 
      }, 'Failed to process VideoUploaded event');
      
      // Re-queue the event for retry (in a real system, this would go to a dead letter queue)
      this.queue.push(event);
    }
  }

  private async createNotifySubscriberEvent(
    videoEvent: VideoUploadedEvent,
    userId: string,
  ): Promise<void> {
    const notifyEvent = createNotifySubscriberEvent(
      userId,
      videoEvent.channelId,
      videoEvent.videoId,
      videoEvent.title,
    );

    try {
      await this.eventBus.publish('NotifySubscriber', notifyEvent);
      this.logger.debug({ 
        userId, 
        videoId: videoEvent.videoId, 
        eventId: notifyEvent.id 
      }, 'NotifySubscriber event published');
    } catch (error) {
      this.logger.error({ 
        userId, 
        videoId: videoEvent.videoId, 
        error: error instanceof Error ? error.message : String(error) 
      }, 'Failed to publish NotifySubscriber event');
      throw error;
    }
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  private get logger() {
    return logger.child({ service: 'NotificationOrchestrator' });
  }
}
