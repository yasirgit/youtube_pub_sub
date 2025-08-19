export interface IdempotencyStore {
  isProcessed(key: string): Promise<boolean>;
  markProcessed(key: string, ttlSeconds?: number): Promise<void>;
  clear(key: string): Promise<void>;
}

export class InMemoryIdempotencyStore implements IdempotencyStore {
  private processedKeys = new Map<string, { timestamp: number; ttl: number }>();

  async isProcessed(key: string): Promise<boolean> {
    const record = this.processedKeys.get(key);
    if (!record) {
      return false;
    }

    // Check if TTL has expired
    const now = Date.now();
    if (now - record.timestamp > record.ttl * 1000) {
      this.processedKeys.delete(key);
      return false;
    }

    return true;
  }

  async markProcessed(key: string, ttlSeconds: number = 3600): Promise<void> {
    this.processedKeys.set(key, {
      timestamp: Date.now(),
      ttl: ttlSeconds,
    });
  }

  async clear(key: string): Promise<void> {
    this.processedKeys.delete(key);
  }

  // Cleanup expired keys periodically
  cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.processedKeys.entries()) {
      if (now - record.timestamp > record.ttl * 1000) {
        this.processedKeys.delete(key);
      }
    }
  }
}
