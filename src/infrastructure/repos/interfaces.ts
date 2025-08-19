import type { Subscription, Video, Channel, User } from '../../domain/models.js';

export interface SubscriptionRepository {
  create(subscription: Subscription): Promise<Subscription>;
  findByChannelId(channelId: string): Promise<Subscription[]>;
  findByUserId(userId: string): Promise<Subscription[]>;
  delete(userId: string, channelId: string): Promise<boolean>;
  exists(userId: string, channelId: string): Promise<boolean>;
}

export interface VideoRepository {
  create(video: Video): Promise<Video>;
  findById(id: string): Promise<Video | null>;
  findByChannelId(channelId: string): Promise<Video[]>;
  update(id: string, updates: Partial<Video>): Promise<Video>;
}

export interface ChannelRepository {
  create(channel: Channel): Promise<Channel>;
  findById(id: string): Promise<Channel | null>;
  update(id: string, updates: Partial<Channel>): Promise<Channel>;
}

export interface UserRepository {
  create(user: User): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
}
