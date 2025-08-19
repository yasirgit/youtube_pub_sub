import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import type { UploadService } from '../../application/uploadService.js';
import type { SubscriptionService } from '../../application/subscriptionService.js';
import type { DeliveryService } from '../../application/deliveryService.js';
import { logger } from '../../config/logger.js';
import { config } from '../../config/index.js';

export interface ServerDependencies {
  uploadService: UploadService;
  subscriptionService: SubscriptionService;
  deliveryService: DeliveryService;
}

export class HttpServer {
  private app: express.Application;
  private server: any;

  constructor(private dependencies: ServerDependencies) {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet());
    
    // CORS
    this.app.use(cors());
    
    // Request logging
    this.app.use(pinoHttp({ logger }));
    
    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (_req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Metrics endpoint
    this.app.get('/metrics', (_req, res) => {
      const metrics = this.dependencies.deliveryService.getMetrics();
      res.json(metrics);
    });

    // Channel routes
    this.app.post('/channels/:channelId/subscribe', this.handleSubscribe.bind(this));
    this.app.post('/channels/:channelId/videos', this.handleUploadVideo.bind(this));

    // 404 handler
    this.app.use('*', (_req, res) => {
      res.status(404).json({ error: 'Not found' });
    });

    // Error handler
    this.app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      logger.error({ error: error.message, stack: error.stack }, 'Unhandled error');
      res.status(500).json({ error: 'Internal server error' });
    });
  }

  private async handleSubscribe(req: express.Request, res: express.Response): Promise<void> {
    try {
      const { channelId } = req.params;
      const { userId } = req.body;

      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }

      if (!channelId) {
        res.status(400).json({ error: 'channelId is required' });
        return;
      }

      const subscription = await this.dependencies.subscriptionService.subscribe({
        userId,
        channelId,
      });

      logger.info({ userId, channelId, subscriptionId: subscription.id }, 'User subscribed to channel');
      res.status(204).send();
    } catch (error) {
      logger.error({ error: error instanceof Error ? error.message : String(error) }, 'Subscribe failed');
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else if (error instanceof Error && error.message.includes('already subscribed')) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }

  private async handleUploadVideo(req: express.Request, res: express.Response): Promise<void> {
    try {
      const { channelId } = req.params;
      const { title, description = '', duration = 0 } = req.body;

      if (!title) {
        res.status(400).json({ error: 'title is required' });
        return;
      }

      if (!channelId) {
        res.status(400).json({ error: 'channelId is required' });
        return;
      }

      const result = await this.dependencies.uploadService.uploadVideo({
        title,
        description,
        channelId,
        duration,
      });

      logger.info({ 
        channelId, 
        videoId: result.videoId, 
        title 
      }, 'Video uploaded successfully');

      res.status(201).json(result);
    } catch (error) {
      logger.error({ error: error instanceof Error ? error.message : String(error) }, 'Video upload failed');
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  }

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(config.server.port, () => {
        logger.info({ port: config.server.port }, 'HTTP server started');
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        resolve();
        return;
      }

      this.server.close((error: any) => {
        if (error) {
          logger.error({ error: error.message }, 'Error stopping HTTP server');
          reject(error);
        } else {
          logger.info('HTTP server stopped');
          resolve();
        }
      });
    });
  }

  getApp(): express.Application {
    return this.app;
  }
}
