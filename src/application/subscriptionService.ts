import type { SubscriptionRepository, UserRepository, ChannelRepository } from '../infrastructure/repos/interfaces.js';
import { createSubscription } from '../domain/models.js';
import { logger } from '../config/logger.js';

export interface SubscribeRequest {
  userId: string;
  channelId: string;
}

export interface UnsubscribeRequest {
  userId: string;
  channelId: string;
}

export interface SubscriptionResponse {
  id: string;
  userId: string;
  channelId: string;
  subscribedAt: Date;
  status: string;
}

export class SubscriptionService {
  constructor(
    private subscriptionRepo: SubscriptionRepository,
    private userRepo: UserRepository,
    private channelRepo: ChannelRepository,
  ) {}

  async subscribe(request: SubscribeRequest): Promise<SubscriptionResponse> {
    const logger = this.logger.child({ userId: request.userId, channelId: request.channelId });

    // Verify user exists
    const user = await this.userRepo.findById(request.userId);
    if (!user) {
      throw new Error(`User not found: ${request.userId}`);
    }

    // Verify channel exists
    const channel = await this.channelRepo.findById(request.channelId);
    if (!channel) {
      throw new Error(`Channel not found: ${request.channelId}`);
    }

    // Check if already subscribed
    const exists = await this.subscriptionRepo.exists(request.userId, request.channelId);
    if (exists) {
      throw new Error(`User ${request.userId} is already subscribed to channel ${request.channelId}`);
    }

    // Create subscription
    const subscription = createSubscription(
      this.generateSubscriptionId(),
      request.userId,
      request.channelId,
    );

    const savedSubscription = await this.subscriptionRepo.create(subscription);
    logger.info({ subscriptionId: savedSubscription.id }, 'Subscription created successfully');

    return {
      id: savedSubscription.id,
      userId: savedSubscription.userId,
      channelId: savedSubscription.channelId,
      subscribedAt: savedSubscription.subscribedAt,
      status: savedSubscription.status,
    };
  }

  async unsubscribe(request: UnsubscribeRequest): Promise<boolean> {
    const logger = this.logger.child({ userId: request.userId, channelId: request.channelId });

    const deleted = await this.subscriptionRepo.delete(request.userId, request.channelId);
    if (deleted) {
      logger.info('Subscription deleted successfully');
    } else {
      logger.warn('Subscription not found for deletion');
    }

    return deleted;
  }

  async getSubscribers(channelId: string): Promise<string[]> {
    const subscriptions = await this.subscriptionRepo.findByChannelId(channelId);
    return subscriptions.map((sub) => sub.userId);
  }

  async getUserSubscriptions(userId: string): Promise<SubscriptionResponse[]> {
    const subscriptions = await this.subscriptionRepo.findByUserId(userId);
    return subscriptions.map((sub) => ({
      id: sub.id,
      userId: sub.userId,
      channelId: sub.channelId,
      subscribedAt: sub.subscribedAt,
      status: sub.status,
    }));
  }

  private generateSubscriptionId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private get logger() {
    return logger.child({ service: 'SubscriptionService' });
  }
}
