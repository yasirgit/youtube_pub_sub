import type {
  SubscriptionRepository,
  VideoRepository,
  ChannelRepository,
  UserRepository,
} from './interfaces.js';
import type { Subscription, Video, Channel, User } from '../../domain/models.js';
import { logger } from '../../config/logger.js';

export class InMemorySubscriptionRepository implements SubscriptionRepository {
  private subscriptions = new Map<string, Subscription>();

  private getKey(userId: string, channelId: string): string {
    return `${userId}:${channelId}`;
  }

  async create(subscription: Subscription): Promise<Subscription> {
    const key = this.getKey(subscription.userId, subscription.channelId);
    this.subscriptions.set(key, subscription);
    logger.info(
      { userId: subscription.userId, channelId: subscription.channelId },
      'Subscription created',
    );
    return subscription;
  }

  async findByChannelId(channelId: string): Promise<Subscription[]> {
    const results = Array.from(this.subscriptions.values()).filter(
      (sub) => sub.channelId === channelId && sub.status === 'active',
    );
    logger.debug({ channelId, count: results.length }, 'Found subscriptions for channel');
    return results;
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    const results = Array.from(this.subscriptions.values()).filter(
      (sub) => sub.userId === userId && sub.status === 'active',
    );
    logger.debug({ userId, count: results.length }, 'Found subscriptions for user');
    return results;
  }

  async delete(userId: string, channelId: string): Promise<boolean> {
    const key = this.getKey(userId, channelId);
    const deleted = this.subscriptions.delete(key);
    if (deleted) {
      logger.info({ userId, channelId }, 'Subscription deleted');
    }
    return deleted;
  }

  async exists(userId: string, channelId: string): Promise<boolean> {
    const key = this.getKey(userId, channelId);
    const subscription = this.subscriptions.get(key);
    return subscription?.status === 'active';
  }
}

export class InMemoryVideoRepository implements VideoRepository {
  private videos = new Map<string, Video>();

  async create(video: Video): Promise<Video> {
    this.videos.set(video.id, video);
    logger.info({ videoId: video.id, channelId: video.channelId }, 'Video created');
    return video;
  }

  async findById(id: string): Promise<Video | null> {
    const video = this.videos.get(id) || null;
    logger.debug({ videoId: id, found: !!video }, 'Video lookup');
    return video;
  }

  async findByChannelId(channelId: string): Promise<Video[]> {
    const results = Array.from(this.videos.values()).filter(
      (video) => video.channelId === channelId,
    );
    logger.debug({ channelId, count: results.length }, 'Found videos for channel');
    return results;
  }

  async update(id: string, updates: Partial<Video>): Promise<Video> {
    const video = this.videos.get(id);
    if (!video) {
      throw new Error(`Video not found: ${id}`);
    }
    const updatedVideo = { ...video, ...updates };
    this.videos.set(id, updatedVideo);
    logger.info({ videoId: id, updates }, 'Video updated');
    return updatedVideo;
  }
}

export class InMemoryChannelRepository implements ChannelRepository {
  private channels = new Map<string, Channel>();

  async create(channel: Channel): Promise<Channel> {
    this.channels.set(channel.id, channel);
    logger.info({ channelId: channel.id, name: channel.name }, 'Channel created');
    return channel;
  }

  async findById(id: string): Promise<Channel | null> {
    const channel = this.channels.get(id) || null;
    logger.debug({ channelId: id, found: !!channel }, 'Channel lookup');
    return channel;
  }

  async update(id: string, updates: Partial<Channel>): Promise<Channel> {
    const channel = this.channels.get(id);
    if (!channel) {
      throw new Error(`Channel not found: ${id}`);
    }
    const updatedChannel = { ...channel, ...updates };
    this.channels.set(id, updatedChannel);
    logger.info({ channelId: id, updates }, 'Channel updated');
    return updatedChannel;
  }
}

export class InMemoryUserRepository implements UserRepository {
  private users = new Map<string, User>();

  async create(user: User): Promise<User> {
    this.users.set(user.id, user);
    logger.info({ userId: user.id, username: user.username }, 'User created');
    return user;
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id) || null;
    logger.debug({ userId: id, found: !!user }, 'User lookup');
    return user;
  }

  async findByUsername(username: string): Promise<User | null> {
    const user = Array.from(this.users.values()).find((u) => u.username === username) || null;
    logger.debug({ username, found: !!user }, 'Username lookup');
    return user;
  }
}
