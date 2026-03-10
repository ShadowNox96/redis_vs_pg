export interface ICacheRepository {
  /**
   * Store a value with an optional TTL in seconds.
   */
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;

  /**
   * Retrieve a value by key. Returns null if not found or expired.
   */
  get<T>(key: string): Promise<T | null>;

  /**
   * Delete a specific key.
   */
  del(key: string): Promise<void>;

  /**
   * Check if a key exists and is not expired.
   */
  exists(key: string): Promise<boolean>;

  /**
   * Reset TTL for an existing key.
   */
  expire(key: string, ttlSeconds: number): Promise<void>;

  /**
   * Remove all keys (flush).
   */
  flush(): Promise<void>;
}

export const CACHE_REPOSITORY = Symbol('ICacheRepository');