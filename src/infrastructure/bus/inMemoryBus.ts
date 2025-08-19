import type { DomainEvent } from '../../domain/events.js';
import type { EventBus, EventHandler } from './eventBus.js';
import { logger } from '../../config/logger.js';

export class InMemoryEventBus implements EventBus {
  private handlers = new Map<string, Set<EventHandler>>();
  private outbox: Array<{ topic: string; event: DomainEvent }> = [];
  private isProcessing = false;

  async publish<T extends DomainEvent>(topic: string, event: T): Promise<void> {
    logger.info({ topic, eventId: event.id, eventType: event.type }, 'Publishing event');
    
    // Add to outbox for transaction safety simulation
    this.outbox.push({ topic, event });
    
    // Simulate outbox pattern - process after "commit"
    await this.processOutbox();
  }

  async subscribe<T extends DomainEvent>(
    topic: string,
    handler: EventHandler<T>,
  ): Promise<void> {
    if (!this.handlers.has(topic)) {
      this.handlers.set(topic, new Set());
    }
    this.handlers.get(topic)!.add(handler as EventHandler);
    logger.info({ topic }, 'Handler subscribed to topic');
  }

  async unsubscribe(topic: string, handler: EventHandler): Promise<void> {
    const topicHandlers = this.handlers.get(topic);
    if (topicHandlers) {
      topicHandlers.delete(handler);
      if (topicHandlers.size === 0) {
        this.handlers.delete(topic);
      }
      logger.info({ topic }, 'Handler unsubscribed from topic');
    }
  }

  private async processOutbox(): Promise<void> {
    if (this.isProcessing || this.outbox.length === 0) {
      return;
    }

    this.isProcessing = true;
    
    try {
      const events = [...this.outbox];
      this.outbox = [];

      for (const { topic, event } of events) {
        await this.deliverEvent(topic, event);
      }
    } finally {
      this.isProcessing = false;
      
      // Process any new events that arrived while processing
      if (this.outbox.length > 0) {
        setImmediate(() => this.processOutbox());
      }
    }
  }

  private async deliverEvent(topic: string, event: DomainEvent): Promise<void> {
    const topicHandlers = this.handlers.get(topic);
    if (!topicHandlers || topicHandlers.size === 0) {
      logger.debug({ topic, eventId: event.id }, 'No handlers for topic');
      return;
    }

    const handlers = Array.from(topicHandlers);
    logger.info(
      { topic, eventId: event.id, handlerCount: handlers.length },
      'Delivering event to handlers',
    );

    // Fan out to all handlers asynchronously
    const promises = handlers.map(async (handler) => {
      try {
        await handler(event);
      } catch (error) {
        logger.error(
          { topic, eventId: event.id, error: error instanceof Error ? error.message : String(error) },
          'Handler failed to process event',
        );
      }
    });

    await Promise.allSettled(promises);
  }

  // Method to simulate transaction commit (for outbox pattern demo)
  async commit(): Promise<void> {
    await this.processOutbox();
  }

  // Method to simulate transaction rollback (for outbox pattern demo)
  async rollback(): Promise<void> {
    this.outbox = [];
  }
}
