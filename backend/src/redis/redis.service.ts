import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions } from 'ioredis';

export function parseRedisConnection(redisUrl: string): RedisOptions {
  try {
    const parsed = new URL(redisUrl);
    const dbSegment = parsed.pathname.replace('/', '');
    const db = dbSegment ? Number.parseInt(dbSegment, 10) : 0;

    return {
      host: parsed.hostname || 'localhost',
      port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      db: Number.isNaN(db) ? 0 : db,
      tls: parsed.protocol === 'rediss:' ? {} : undefined,
    };
  } catch {
    return {
      host: 'localhost',
      port: 6379,
    };
  }
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;
  private isConnected = false;

  constructor(private readonly configService: ConfigService) {
    const redisUrl =
      this.configService.get<string>('REDIS_URL') || 'redis://localhost:6379';
    const connection = parseRedisConnection(redisUrl);

    this.client = new Redis({
      ...connection,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => {
        if (times > 3) {
          return null;
        }
        return Math.min(times * 200, 1000);
      },
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      this.logger.log('WORKPLUSE REDIS CONNECTED');
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });

    this.client.on('error', (error: Error) => {
      this.isConnected = false;
      this.logger.warn(`Redis connection warning: ${error.message}`);
    });
  }

  getClient(): Redis {
    return this.client;
  }

  private async ensureConnected(): Promise<boolean> {
    if (this.client.status === 'ready') {
      return true;
    }

    if (this.client.status === 'wait') {
      try {
        await this.client.connect();
        return true;
      } catch {
        return false;
      }
    }

    return this.isConnected;
  }

  async ping(): Promise<{ status: 'up' | 'down'; latencyMs?: number }> {
    const start = Date.now();
    try {
      const connected = await this.ensureConnected();
      if (!connected) {
        return { status: 'down' };
      }
      const pong = await this.client.ping();
      return {
        status: pong === 'PONG' ? 'up' : 'down',
        latencyMs: Date.now() - start,
      };
    } catch {
      return { status: 'down' };
    }
  }

  async get(key: string): Promise<string | null> {
    try {
      const connected = await this.ensureConnected();
      if (!connected) return null;
      return await this.client.get(key);
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    try {
      const connected = await this.ensureConnected();
      if (!connected) return false;
      if (ttlSeconds && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, value);
      }
      return true;
    } catch {
      return false;
    }
  }

  async del(key: string): Promise<void> {
    try {
      const connected = await this.ensureConnected();
      if (!connected) return;
      await this.client.del(key);
    } catch {
      // Ignore cache delete errors when Redis is unavailable
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    try {
      const connected = await this.ensureConnected();
      if (!connected) return;
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch {
      // Ignore cache delete errors when Redis is unavailable
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds = 60): Promise<boolean> {
    try {
      return await this.set(key, JSON.stringify(value), ttlSeconds);
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    try {
      if (this.client.status !== 'end') {
        this.client.disconnect();
      }
    } catch {
      // Ignore disconnect errors on shutdown
    }
  }
}
