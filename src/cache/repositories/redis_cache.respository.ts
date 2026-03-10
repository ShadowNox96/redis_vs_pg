import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis'; // or your preferred redis module
import Redis from 'ioredis';
import { ICacheRepository } from '../interfaces';

/**
 * Drop-in Redis implementation of ICacheRepository.
 * Swap PostgresCacheRepository for this one in CacheModule
 * and nothing else in your app needs to change.
 */
@Injectable()
export class RedisCacheRepository implements ICacheRepository {
  constructor(
    @InjectRedis()
    private readonly redis: Redis,
  ) {}

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);

    if (ttlSeconds) {
      await this.redis.set(key, serialized, 'EX', ttlSeconds);
    } else {
      await this.redis.set(key, serialized);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const count = await this.redis.exists(key);
    return count > 0;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.redis.expire(key, ttlSeconds);
  }

  async flush(): Promise<void> {
    await this.redis.flushdb();
  }
}