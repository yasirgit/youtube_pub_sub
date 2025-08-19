import type { DomainEvent } from '../../domain/events.js';
import type { EventBus, EventHandler, EventBusConfig } from './eventBus.js';
import { logger } from '../../config/logger.js';

export class KafkaEventBus implements EventBus {
  private handlers = new Map<string, Set<EventHandler>>();
  private config: EventBusConfig['kafka'];

  constructor(config?: EventBusConfig['kafka']) {
    this.config = config;
    logger.info({ config: this.config }, 'KafkaEventBus initialized (stub mode)');
  }

  async publish<T extends DomainEvent>(topic: string, event: T): Promise<void> {
    logger.info(
      { topic, eventId: event.id, eventType: event.type, kafka: true },
      'Publishing event to Kafka (stub)',
    );

    // In a real implementation, this would:
    // 1. Serialize the event
    // 2. Send to Kafka producer
    // 3. Handle acks and retries
    
    // For now, simulate async Kafka publishing
    await new Promise((resolve) => setTimeout(resolve, 10));
    
    // Also deliver locally for testing
    await this.deliverEvent(topic, event);
  }

  async subscribe<T extends DomainEvent>(
    topic: string,
    handler: EventHandler<T>,
  ): Promise<void> {
    if (!this.handlers.has(topic)) {
      this.handlers.set(topic, new Set());
    }
    this.handlers.get(topic)!.add(handler as EventHandler);
    
    logger.info(
      { topic, kafka: true, brokers: this.config?.brokers },
      'Subscribed to Kafka topic (stub)',
    );

    // In a real implementation, this would:
    // 1. Create Kafka consumer group
    // 2. Subscribe to topic
    // 3. Start consuming messages
    // 4. Deserialize and route to handler
  }

  async unsubscribe(topic: string, handler: EventHandler): Promise<void> {
    const topicHandlers = this.handlers.get(topic);
    if (topicHandlers) {
      topicHandlers.delete(handler);
      if (topicHandlers.size === 0) {
        this.handlers.delete(topic);
      }
      logger.info({ topic, kafka: true }, 'Unsubscribed from Kafka topic (stub)');
    }
  }

  private async deliverEvent(topic: string, event: DomainEvent): Promise<void> {
    const topicHandlers = this.handlers.get(topic);
    if (!topicHandlers || topicHandlers.size === 0) {
      return;
    }

    const handlers = Array.from(topicHandlers);
    const promises = handlers.map(async (handler) => {
      try {
        await handler(event);
      } catch (error) {
        logger.error(
          { topic, eventId: event.id, error: error instanceof Error ? error.message : String(error) },
          'Kafka handler failed to process event',
        );
      }
    });

    await Promise.allSettled(promises);
  }

  // Kafka-specific methods for real implementation
  async connect(): Promise<void> {
    logger.info('Connecting to Kafka (stub)');
    // Would connect to Kafka brokers
  }

  async disconnect(): Promise<void> {
    logger.info('Disconnecting from Kafka (stub)');
    // Would close Kafka connections
  }
}
