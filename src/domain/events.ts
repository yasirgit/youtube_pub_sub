export interface BaseEvent {
  id: string;
  occurredAt: Date;
  version: string;
}

export interface VideoUploadedEvent extends BaseEvent {
  type: 'VideoUploaded';
  channelId: string;
  videoId: string;
  title: string;
}

export interface NotifySubscriberEvent extends BaseEvent {
  type: 'NotifySubscriber';
  userId: string;
  channelId: string;
  videoId: string;
  title: string;
  idempotencyKey: string;
  attempt: number;
}

export interface NotificationSentEvent extends BaseEvent {
  type: 'NotificationSent';
  userId: string;
  channelId: string;
  videoId: string;
}

export interface NotificationFailedEvent extends BaseEvent {
  type: 'NotificationFailed';
  userId: string;
  channelId: string;
  videoId: string;
  reason: string;
  attempt: number;
}

export type DomainEvent =
  | VideoUploadedEvent
  | NotifySubscriberEvent
  | NotificationSentEvent
  | NotificationFailedEvent;

export const createEventId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const createVideoUploadedEvent = (
  channelId: string,
  videoId: string,
  title: string,
): VideoUploadedEvent => ({
  id: createEventId(),
  type: 'VideoUploaded',
  channelId,
  videoId,
  title,
  occurredAt: new Date(),
  version: '1.0',
});

export const createNotifySubscriberEvent = (
  userId: string,
  channelId: string,
  videoId: string,
  title: string,
  attempt: number = 1,
): NotifySubscriberEvent => ({
  id: createEventId(),
  type: 'NotifySubscriber',
  userId,
  channelId,
  videoId,
  title,
  idempotencyKey: `notify:${userId}:${videoId}`,
  attempt,
  occurredAt: new Date(),
  version: '1.0',
});

export const createNotificationSentEvent = (
  userId: string,
  channelId: string,
  videoId: string,
): NotificationSentEvent => ({
  id: createEventId(),
  type: 'NotificationSent',
  userId,
  channelId,
  videoId,
  occurredAt: new Date(),
  version: '1.0',
});

export const createNotificationFailedEvent = (
  userId: string,
  channelId: string,
  videoId: string,
  reason: string,
  attempt: number,
): NotificationFailedEvent => ({
  id: createEventId(),
  type: 'NotificationFailed',
  userId,
  channelId,
  videoId,
  reason,
  attempt,
  occurredAt: new Date(),
  version: '1.0',
});
