# YouTube-like Pub/Sub Notification System

A complete Event-Driven Architecture implementation of a YouTube-like subscription and notification system built with Node.js, TypeScript, and modern software engineering practices.

## 🎯 Overview

This system demonstrates a production-ready pub/sub notification architecture where:

1. **Creators upload videos** → `VideoUploaded` event is published
2. **System fans out** → `NotifySubscriber` events are created for each channel subscriber
3. **Notifications are delivered** → With retry logic, idempotency, and failure handling
4. **Metrics are tracked** → Real-time delivery statistics and performance monitoring

## 🏗️ Architecture

### Event Flow

```mermaid
sequenceDiagram
    participant Client
    participant API as HTTP API
    participant Upload as UploadService
    participant Bus as EventBus
    participant Orchestrator
    participant Subs as SubscriptionRepo
    participant Delivery as DeliveryService
    Client->>API: POST /channels/:id/videos
    API->>Upload: createVideo()
    Upload->>Bus: publish(VideoUploaded)
    Bus->>Orchestrator: on(VideoUploaded)
    Orchestrator->>Subs: getSubscribers(channelId)
    Orchestrator->>Bus: publish(NotifySubscriber*) (fan-out)
    Bus->>Delivery: on(NotifySubscriber)
    Delivery->>Delivery: retries + idempotency
    Delivery-->>Client: notifications delivered
```

### System Components

- **Domain Layer**: Events, models, and business logic
- **Application Layer**: Use cases and orchestration services
- **Infrastructure Layer**: Event bus, repositories, and external integrations
- **Interface Layer**: HTTP API and request handling

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ (LTS recommended)
- npm 8+

### Installation

```bash
# Clone and install dependencies
git clone <repository-url>
cd youtube_pub_sub
npm install

# Start the application
npm run dev
```

The server will start on `http://localhost:3000` with demo data seeded.

### Environment Configuration

Copy `env.example` to `.env` and customize:

```bash
# Event Bus Configuration
BUS=memory                    # memory | kafka
# BUS=kafka

# Redis Configuration (for Redis-based components)
REDIS_URL=redis://localhost:6379

# Delivery Service Configuration
DELIVERY_CONCURRENCY=10      # Concurrent notification processing
DELIVERY_MAX_RETRIES=3       # Max retry attempts
DELIVERY_FAIL_RATE=0.1       # Simulated failure rate (10%)

# Server Configuration
PORT=3000
NODE_ENV=development

# Logging
LOG_LEVEL=info
```

## 📡 API Endpoints

### Health Check
```bash
GET /health
# Response: { "status": "ok", "timestamp": "2024-01-01T00:00:00.000Z" }
```

### Metrics
```bash
GET /metrics
# Response: { "sent": 150, "failed": 5, "inflight": 0, "queued": 0 }
```

### Subscribe to Channel
```bash
POST /channels/:channelId/subscribe
Content-Type: application/json

{
  "userId": "user-123"
}

# Response: 204 No Content
```

### Upload Video
```bash
POST /channels/:channelId/videos
Content-Type: application/json

{
  "title": "Event-Driven Architecture Deep Dive",
  "description": "Learn about EDA patterns and implementation",
  "duration": 1800
}

# Response: 201 Created
{
  "videoId": "video_1704067200000_abc123",
  "title": "Event-Driven Architecture Deep Dive",
  "channelId": "channel-42"
}
```

## 🧪 Testing

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Test Coverage
```bash
npm test -- --coverage
```

## 🔧 Development

### Available Scripts

```bash
npm run dev          # Start development server with tsx
npm run build        # Build TypeScript to JavaScript
npm run start        # Start production server
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues
npm run format       # Format code with Prettier
npm run clean        # Clean build artifacts
```

### Project Structure

```
src/
├── domain/                 # Domain models and events
│   ├── events.ts          # Event definitions and factories
│   └── models.ts          # Domain entities
├── application/            # Application services (use cases)
│   ├── uploadService.ts   # Video upload orchestration
│   ├── subscriptionService.ts # Subscription management
│   ├── notificationOrchestrator.ts # Event fan-out
│   └── deliveryService.ts # Notification delivery with retries
├── infrastructure/         # External integrations
│   ├── bus/               # Event bus implementations
│   │   ├── inMemoryBus.ts # In-memory event bus
│   │   └── kafkaBus.ts    # Kafka event bus (stub)
│   ├── repos/             # Repository implementations
│   │   ├── inMemory.ts    # In-memory repositories
│   │   └── redisRepo.ts   # Redis repositories (stub)
│   └── idempotency/       # Idempotency handling
│       └── idempotencyStore.ts
├── interfaces/             # External interfaces
│   └── http/              # HTTP API
│       └── server.ts      # Express server setup
├── config/                 # Configuration and logging
│   ├── index.ts           # Environment configuration
│   └── logger.ts          # Pino logger setup
└── main.ts                # Application entry point
```

## 🎭 Demo Mode

When you run `npm run dev`, the system:

1. **Seeds 5,000 subscribers** to `channel-42`
2. **Starts the HTTP server** on port 3000
3. **Logs metrics every 5 seconds** showing live delivery statistics
4. **Accepts video uploads** that trigger the complete notification flow

### Demo Commands

```bash
# Subscribe a user to the demo channel
curl -X POST localhost:3000/channels/channel-42/subscribe \
  -H "Content-Type: application/json" \
  -d '{"userId": "demo-user-1"}'

# Upload a video (triggers notifications to all 5,000 subscribers)
curl -X POST localhost:3000/channels/channel-42/videos \
  -H "Content-Type: application/json" \
  -d '{"title": "EDA Deep Dive", "description": "Event-Driven Architecture patterns"}'

# Check live metrics
curl localhost:3000/metrics
```

## 🏭 Production Features

### Event-Driven Architecture
- **Asynchronous processing** with non-blocking fan-out
- **Event sourcing** ready with outbox pattern simulation
- **Dead letter queue** handling for failed notifications
- **Event versioning** and schema evolution support

### Reliability & Resilience
- **Idempotency** via configurable TTL-based deduplication
- **Exponential backoff** with jitter for retries
- **Circuit breaker** patterns for external service failures
- **Graceful shutdown** with signal handling

### Performance & Scalability
- **Batched processing** to prevent main-loop blocking
- **Configurable concurrency** for notification delivery
- **Sharding support** for high-volume channels
- **Memory-efficient** event handling

### Observability
- **Structured logging** with Pino and request correlation
- **Metrics collection** for delivery success/failure rates
- **OpenTelemetry** hooks for distributed tracing
- **Health checks** and readiness probes

## 🔄 Event Types

### VideoUploaded
```typescript
{
  id: string;
  type: 'VideoUploaded';
  channelId: string;
  videoId: string;
  title: string;
  occurredAt: Date;
  version: string;
}
```

### NotifySubscriber
```typescript
{
  id: string;
  type: 'NotifySubscriber';
  userId: string;
  channelId: string;
  videoId: string;
  title: string;
  idempotencyKey: string;
  attempt: number;
  occurredAt: Date;
  version: string;
}
```

### NotificationSent
```typescript
{
  id: string;
  type: 'NotificationSent';
  userId: string;
  channelId: string;
  videoId: string;
  occurredAt: Date;
  version: string;
}
```

### NotificationFailed
```typescript
{
  id: string;
  type: 'NotificationFailed';
  userId: string;
  channelId: string;
  videoId: string;
  reason: string;
  attempt: number;
  occurredAt: Date;
  version: string;
}
```

## 🚀 Deployment

### Docker (Coming Soon)
```bash
# Build image
docker build -t youtube-pub-sub .

# Run container
docker run -p 3000:3000 youtube-pub-sub
```

### Kubernetes (Coming Soon)
```bash
# Apply manifests
kubectl apply -f k8s/

# Check status
kubectl get pods -l app=youtube-pub-sub
```

## 🔌 Extensibility

### Adding New Event Types
1. Define event interface in `src/domain/events.ts`
2. Create event factory function
3. Add event handler in relevant service
4. Update tests

### Adding New Notification Channels
1. Implement delivery logic in `DeliveryService`
2. Add configuration options
3. Update metrics collection
4. Add integration tests

### Switching Event Bus
1. Set `BUS=kafka` in environment
2. Configure Kafka connection details
3. Implement real Kafka producer/consumer in `KafkaEventBus`

## 🐛 Troubleshooting

### Common Issues

**Server won't start**
- Check Node.js version (requires 18+)
- Verify all dependencies are installed
- Check port availability

**Tests failing**
- Ensure Jest is properly configured for ESM
- Check TypeScript compilation
- Verify test environment setup

**High memory usage**
- Reduce `DELIVERY_CONCURRENCY`
- Monitor event queue sizes
- Check for memory leaks in event handlers

**Notifications not delivering**
- Check delivery service logs
- Verify idempotency store configuration
- Monitor retry attempts and backoff

### Debug Mode

```bash
# Enable debug logging
LOG_LEVEL=debug npm run dev

# Run with Node.js inspector
node --inspect -r tsx src/main.ts
```

## 📚 Further Reading

- [Event-Driven Architecture Patterns](https://martinfowler.com/articles/201701-event-driven.html)
- [Outbox Pattern for Reliable Event Publishing](https://microservices.io/patterns/data/outbox.html)
- [Idempotency in Distributed Systems](https://aws.amazon.com/builders-library/making-retries-safe-with-exponential-backoff-and-jitter/)
- [Event Sourcing and CQRS](https://martinfowler.com/eaaDev/EventSourcing.html)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

- Built with modern Node.js and TypeScript best practices
- Inspired by real-world event-driven systems
- Designed for production readiness and scalability
