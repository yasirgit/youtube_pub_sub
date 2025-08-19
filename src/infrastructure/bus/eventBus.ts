import type { DomainEvent } from '../../domain/events.js';

export interface EventHandler<T extends DomainEvent = DomainEvent> {
  (event: T): Promise<void>;
}

export interface EventBus {
  publish<T extends DomainEvent>(topic: string, event: T): Promise<void>;
  subscribe<T extends DomainEvent>(
    topic: string,
    handler: EventHandler<T>,
  ): Promise<void>;
  unsubscribe(topic: string, handler: EventHandler): Promise<void>;
}

export interface EventBusConfig {
  type: 'memory' | 'kafka';
  kafka?: {
    brokers: string[];
    clientId: string;
    groupId: string;
  };
}
