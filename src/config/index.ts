import dotenv from 'dotenv';

dotenv.config();

export interface Config {
  bus: {
    type: 'memory' | 'kafka';
    kafka?: {
      brokers: string[];
      clientId: string;
      groupId: string;
    };
  };
  redis: {
    url: string;
  };
  delivery: {
    concurrency: number;
    maxRetries: number;
    failRate: number;
  };
  server: {
    port: number;
    nodeEnv: string;
  };
  logging: {
    level: string;
  };
}

export const config: Config = {
  bus: {
    type: (process.env['BUS'] as 'memory' | 'kafka') || 'memory',
    ...(process.env['BUS'] === 'kafka' && {
      kafka: {
        brokers: process.env['KAFKA_BROKERS']?.split(',') || ['localhost:9092'],
        clientId: process.env['KAFKA_CLIENT_ID'] || 'youtube-pub-sub',
        groupId: process.env['KAFKA_GROUP_ID'] || 'youtube-pub-sub-group',
      },
    }),
  },
  redis: {
    url: process.env['REDIS_URL'] || 'redis://localhost:6379',
  },
  delivery: {
    concurrency: parseInt(process.env['DELIVERY_CONCURRENCY'] || '10', 10),
    maxRetries: parseInt(process.env['DELIVERY_MAX_RETRIES'] || '3', 10),
    failRate: parseFloat(process.env['DELIVERY_FAIL_RATE'] || '0.1'),
  },
  server: {
    port: parseInt(process.env['PORT'] || '3000', 10),
    nodeEnv: process.env['NODE_ENV'] || 'development',
  },
  logging: {
    level: process.env['LOG_LEVEL'] || 'info',
  },
};
