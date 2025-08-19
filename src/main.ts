import { config } from './config/index.js';
import { logger } from './config/logger.js';
import { InMemoryEventBus } from './infrastructure/bus/inMemoryBus.js';
import { KafkaEventBus } from './infrastructure/bus/kafkaBus.js';
import { InMemorySubscriptionRepository, InMemoryVideoRepository, InMemoryChannelRepository, InMemoryUserRepository } from './infrastructure/repos/inMemory.js';
import { RedisSubscriptionRepository, RedisVideoRepository, RedisChannelRepository, RedisUserRepository } from './infrastructure/repos/redisRepo.js';
import { InMemoryIdempotencyStore } from './infrastructure/idempotency/idempotencyStore.js';
import { UploadService } from './application/uploadService.js';
import { SubscriptionService } from './application/subscriptionService.js';
import { NotificationOrchestrator } from './application/notificationOrchestrator.js';
import { DeliveryService } from './application/deliveryService.js';
import { HttpServer } from './interfaces/http/server.js';
import { createUser, createChannel } from './domain/models.js';

class Application {
  private eventBus!: InMemoryEventBus | KafkaEventBus;
  private httpServer!: HttpServer;
  private userRepo!: InMemoryUserRepository;
  private channelRepo!: InMemoryChannelRepository;
  private subscriptionService!: SubscriptionService;
  private shutdownHandlers: Array<() => Promise<void>> = [];

  constructor() {
    this.initializeComponents();
    this.setupShutdownHandlers();
  }

  private initializeComponents(): void {
    // Initialize event bus based on configuration
    if (config.bus.type === 'kafka') {
      this.eventBus = new KafkaEventBus(config.bus.kafka);
    } else {
      this.eventBus = new InMemoryEventBus();
    }

    // Initialize repositories based on configuration
    const useRedis = config.redis.url !== 'redis://localhost:6379';
    
    const subscriptionRepo = useRedis 
      ? new RedisSubscriptionRepository(config.redis.url)
      : new InMemorySubscriptionRepository();
    
    const videoRepo = useRedis 
      ? new RedisVideoRepository(config.redis.url)
      : new InMemoryVideoRepository();
    
    const channelRepo = useRedis 
      ? new RedisChannelRepository(config.redis.url)
      : new InMemoryChannelRepository();
    
    const userRepo = useRedis 
      ? new RedisUserRepository(config.redis.url)
      : new InMemoryUserRepository();

    // Initialize idempotency store
    const idempotencyStore = new InMemoryIdempotencyStore();

    // Initialize application services
    const uploadService = new UploadService(videoRepo, channelRepo, this.eventBus);
    this.subscriptionService = new SubscriptionService(subscriptionRepo, userRepo, channelRepo);
    new NotificationOrchestrator(this.eventBus, subscriptionRepo);
    const deliveryService = new DeliveryService(this.eventBus, idempotencyStore);

    // Store repositories for seeding (cast to specific type for seeding)
    this.userRepo = userRepo as InMemoryUserRepository;
    this.channelRepo = channelRepo as InMemoryChannelRepository;

    // Wire the repositories to the HTTP server dependencies
    this.httpServer = new HttpServer({
      uploadService,
      subscriptionService: this.subscriptionService,
      deliveryService,
    });



    // Add shutdown handlers
    this.shutdownHandlers.push(async () => {
      await this.httpServer.stop();
    });

    if (config.bus.type === 'kafka') {
      this.shutdownHandlers.push(async () => {
        await (this.eventBus as KafkaEventBus).disconnect();
      });
    }

    logger.info({ 
      busType: config.bus.type, 
      useRedis, 
      deliveryConcurrency: config.delivery.concurrency,
      deliveryMaxRetries: config.delivery.maxRetries,
      deliveryFailRate: config.delivery.failRate 
    }, 'Application components initialized');
  }

  private async seedData(): Promise<void> {
    const logger = this.logger.child({ operation: 'seedData' });
    
    try {
      // Create demo channel
      const channel = createChannel(
        'channel-42',
        'Tech Deep Dives',
        'Deep technical content about software architecture',
        'creator-1'
      );

      // Persist the channel first
      await this.channelRepo.create(channel);

      // Create demo users and subscribe them to the channel
      const userCount = 5000;

      logger.info({ userCount, channelId: channel.id }, 'Starting data seeding');

      for (let i = 1; i <= userCount; i++) {
        const user = createUser(
          `user-${i}`,
          `techuser${i}`,
          `user${i}@example.com`
        );

        // Create user and subscription
        await this.userRepo.create(user);
        await this.subscriptionService.subscribe({
          userId: user.id,
          channelId: channel.id,
        });

        if (i % 1000 === 0) {
          logger.info({ progress: `${i}/${userCount}` }, 'Seeding progress');
        }
      }
      logger.info({ 
        userCount, 
        channelId: channel.id 
      }, 'Data seeding completed successfully');

    } catch (error) {
      logger.error({ 
        error: error instanceof Error ? error.message : String(error) 
      }, 'Data seeding failed');
      throw error;
    }
  }

  private setupShutdownHandlers(): void {
    const gracefulShutdown = async (signal: string) => {
      logger.info({ signal }, 'Received shutdown signal, starting graceful shutdown');
      
      try {
        // Execute shutdown handlers in parallel
        await Promise.allSettled(this.shutdownHandlers.map(handler => handler()));
        logger.info('Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error({ 
          error: error instanceof Error ? error.message : String(error) 
        }, 'Error during graceful shutdown');
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  }

  async start(): Promise<void> {
    try {
      // Seed demo data
      await this.seedData();

      // Start HTTP server
      await this.httpServer.start();

      logger.info({ 
        port: config.server.port,
        environment: config.server.nodeEnv 
      }, 'Application started successfully');

      // Log metrics every 5 seconds for demo purposes
      setInterval(() => {
        const metrics = (this.httpServer as any).dependencies.deliveryService.getMetrics();
        logger.info({ metrics }, 'Current delivery metrics');
      }, 5000);

    } catch (error) {
      logger.error({ 
        error: error instanceof Error ? error.message : String(error) 
      }, 'Failed to start application');
      throw error;
    }
  }

  private get logger() {
    return logger.child({ component: 'Application' });
  }
}

// Start the application
if (import.meta.url === `file://${process.argv[1]}`) {
  const app = new Application();
  
  app.start().catch((error) => {
    logger.error({ error: error.message }, 'Application startup failed');
    process.exit(1);
  });
}
