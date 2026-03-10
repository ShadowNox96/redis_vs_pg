import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ICacheRepository } from '../interfaces/cache.interface';

@Injectable()
export class PostgresCacheRepository implements ICacheRepository, OnModuleInit {
  private readonly logger = new Logger(PostgresCacheRepository.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.createTableIfNotExists();
  }

  private async createTableIfNotExists(): Promise<void> {
    await this.dataSource.query(`
      CREATE UNLOGGED TABLE IF NOT EXISTS cache_store (
        key         TEXT        PRIMARY KEY,
        value       JSONB       NOT NULL,
        expires_at  TIMESTAMPTZ
      );

      CREATE INDEX IF NOT EXISTS idx_cache_store_expires_at
        ON cache_store (expires_at)
        WHERE expires_at IS NOT NULL;
    `);

    this.logger.log('cache_store unlogged table ready');
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds
      ? new Date(Date.now() + ttlSeconds * 1000).toISOString()
      : null;

    await this.dataSource.query(
      `
      INSERT INTO cache_store (key, value, expires_at)
      VALUES ($1, $2::jsonb, $3)
      ON CONFLICT (key) DO UPDATE
        SET value      = EXCLUDED.value,
            expires_at = EXCLUDED.expires_at
      `,
      [key, JSON.stringify(value), expiresAt],
    );
  }

  async get<T>(key: string): Promise<T | null> {
    const rows = await this.dataSource.query<{ value: T }[]>(
      `
      SELECT value
      FROM   cache_store
      WHERE  key = $1
        AND  (expires_at IS NULL OR expires_at > NOW())
      `,
      [key],
    );

    if (!rows.length) return null;

    return rows[0].value as T;
  }

  async del(key: string): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM cache_store WHERE key = $1`,
      [key],
    );
  }

  async exists(key: string): Promise<boolean> {
    const rows = await this.dataSource.query<{ exists: boolean }[]>(
      `
      SELECT EXISTS (
        SELECT 1
        FROM   cache_store
        WHERE  key = $1
          AND  (expires_at IS NULL OR expires_at > NOW())
      ) AS exists
      `,
      [key],
    );

    return rows[0].exists;
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    await this.dataSource.query(
      `
      UPDATE cache_store
      SET    expires_at = $2
      WHERE  key = $1
        AND  (expires_at IS NULL OR expires_at > NOW())
      `,
      [key, expiresAt],
    );
  }

  async flush(): Promise<void> {
    await this.dataSource.query(`TRUNCATE TABLE cache_store`);
  }

  /**
   * Optional: purge expired rows (call this from a scheduled job).
   */
  async purgeExpired(): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM cache_store WHERE expires_at <= NOW()`,
    );
  }
}