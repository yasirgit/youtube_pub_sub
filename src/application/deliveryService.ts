import type { EventBus } from '../infrastructure/bus/eventBus.js';
import type { IdempotencyStore } from '../infrastructure/idempotency/idempotencyStore.js';
import type { NotifySubscriberEvent } from '../domain/events.js';
import { createNotificationSentEvent, createNotificationFailedEvent } from '../domain/events.js';
import { logger } from '../config/logger.js';
import { config } from '../config/index.js';

export interface DeliveryMetrics {
  sent: number;
  failed: number;
  inflight: number;
  queued: number;
}

export class DeliveryService {
  private metrics: DeliveryMetrics = {
    sent: 0,
    failed: 0,
    inflight: 0,
    queued: 0,
  };

  private processing = false;
  private queue: NotifySubscriberEvent[] = [];

  constructor(
    private eventBus: EventBus,
    private idempotencyStore: IdempotencyStore,
  ) {
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.eventBus.subscribe('NotifySubscriber', this.handleNotifySubscriber.bind(this));
  }

  private async handleNotifySubscriber(event: NotifySubscriberEvent): Promise<void> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      userId: event.userId, 
      videoId: event.videoId,
      attempt: event.attempt 
    });

    logger.info('Processing NotifySubscriber event');

    // Add to processing queue
    this.queue.push(event);
    this.metrics.queued++;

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
        this.metrics.queued--;
        this.metrics.inflight++;
        
        await this.processNotification(event);
        this.metrics.inflight--;
      }
    } finally {
      this.processing = false;
      
      // Process any new events that arrived while processing
      if (this.queue.length > 0) {
        setImmediate(() => this.processQueue());
      }
    }
  }

  private async processNotification(event: NotifySubscriberEvent): Promise<void> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      userId: event.userId, 
      videoId: event.videoId,
      attempt: event.attempt 
    });

    try {
      // Check idempotency
      const isProcessed = await this.idempotencyStore.isProcessed(event.idempotencyKey);
      if (isProcessed) {
        logger.info({ idempotencyKey: event.idempotencyKey }, 'Notification already processed, skipping');
        return;
      }

      // Simulate delivery with configurable failure rate
      const success = await this.deliverNotification(event);
      
      if (success) {
        // Mark as processed
        await this.idempotencyStore.markProcessed(event.idempotencyKey);
        
        // Publish success event
        const successEvent = createNotificationSentEvent(
          event.userId,
          event.channelId,
          event.videoId,
        );
        await this.eventBus.publish('NotificationSent', successEvent);
        
        this.metrics.sent++;
        logger.info('Notification delivered successfully');
      } else {
        // Handle failure with retries
        await this.handleDeliveryFailure(event);
      }
    } catch (error) {
      logger.error({ 
        error: error instanceof Error ? error.message : String(error) 
      }, 'Failed to process notification');
      
      await this.handleDeliveryFailure(event);
    }
  }

  private async deliverNotification(event: NotifySubscriberEvent): Promise<boolean> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      userId: event.userId, 
      videoId: event.videoId 
    });

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 100 + 50));

    // Simulate configurable failure rate
    const shouldFail = Math.random() < config.delivery.failRate;
    
    if (shouldFail) {
      logger.warn('Simulated delivery failure');
      return false;
    }

    // Simulate actual notification delivery
    logger.debug('Simulating notification delivery to user');
    
    // In a real implementation, this would:
    // 1. Send push notification
    // 2. Send email
    // 3. Send SMS
    // 4. Update in-app notification center
    
    return true;
  }

  private async handleDeliveryFailure(event: NotifySubscriberEvent): Promise<void> {
    const logger = this.logger.child({ 
      eventId: event.id, 
      userId: event.userId, 
      videoId: event.videoId,
      attempt: event.attempt 
    });

    if (event.attempt >= config.delivery.maxRetries) {
      // Max retries exceeded, publish failure event
      const failureEvent = createNotificationFailedEvent(
        event.userId,
        event.channelId,
        event.videoId,
        'Max retries exceeded',
        event.attempt,
      );
      
      await this.eventBus.publish('NotificationFailed', failureEvent);
      this.metrics.failed++;
      
      logger.error({ 
        attempt: event.attempt, 
        maxRetries: config.delivery.maxRetries 
      }, 'Max retries exceeded, marking as failed');
      return;
    }

    // Retry with exponential backoff and jitter
    const delay = this.calculateRetryDelay(event.attempt);
    logger.info({ 
      attempt: event.attempt, 
      delay, 
      maxRetries: config.delivery.maxRetries 
    }, 'Scheduling retry');

    // Re-queue with incremented attempt count
    setTimeout(() => {
      const retryEvent = {
        ...event,
        attempt: event.attempt + 1,
      };
      this.queue.push(retryEvent);
      this.metrics.queued++;
      
      if (!this.processing) {
        this.processQueue();
      }
    }, delay);
  }

  private calculateRetryDelay(attempt: number): number {
    const baseDelay = 1000; // 1 second
    const exponentialDelay = baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay; // 10% jitter
    return Math.min(exponentialDelay + jitter, 30000); // Cap at 30 seconds
  }

  getMetrics(): DeliveryMetrics {
    return { ...this.metrics };
  }

  private get logger() {
    return logger.child({ service: 'DeliveryService' });
  }
}
