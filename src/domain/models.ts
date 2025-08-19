export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  creatorId: string;
  createdAt: Date;
  subscriberCount: number;
}

export interface Video {
  id: string;
  title: string;
  description: string;
  channelId: string;
  uploadDate: Date;
  duration: number;
  status: 'processing' | 'ready' | 'failed';
}

export interface Subscription {
  id: string;
  userId: string;
  channelId: string;
  subscribedAt: Date;
  status: 'active' | 'inactive';
}

export const createUser = (
  id: string,
  username: string,
  email: string,
): User => ({
  id,
  username,
  email,
  createdAt: new Date(),
});

export const createChannel = (
  id: string,
  name: string,
  description: string,
  creatorId: string,
): Channel => ({
  id,
  name,
  description,
  creatorId,
  createdAt: new Date(),
  subscriberCount: 0,
});

export const createVideo = (
  id: string,
  title: string,
  description: string,
  channelId: string,
  duration: number = 0,
): Video => ({
  id,
  title,
  description,
  channelId,
  uploadDate: new Date(),
  duration,
  status: 'processing',
});

export const createSubscription = (
  id: string,
  userId: string,
  channelId: string,
): Subscription => ({
  id,
  userId,
  channelId,
  subscribedAt: new Date(),
  status: 'active',
});
