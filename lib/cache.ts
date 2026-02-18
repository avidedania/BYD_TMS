/**
 * Redis Cache Utility
 * Provides caching layer for frequently accessed data
 * Uses Upstash Redis (serverless) or falls back to in-memory cache
 */

interface CacheOptions {
  ttl?: number; // Time to live in seconds
  tags?: string[]; // Cache tags for invalidation
}

class CacheManager {
  private redis: any = null;
  private memoryCache: Map<string, { data: any; expires: number }> = new Map();
  private enabled: boolean = false;

  constructor() {
    // Check if Redis is configured
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      this.initRedis();
    } else {
      console.warn('Redis not configured. Using in-memory cache (not shared across instances)');
      this.enabled = true; // Still enable memory cache
    }
  }

  private async initRedis() {
    try {
      // Dynamic import to avoid errors if package not installed
      // Check if package exists first
      let Redis;
      try {
        const redisModule = await import('@upstash/redis');
        Redis = redisModule.Redis;
      } catch (importError: any) {
        // Package not installed - this is fine, we'll use memory cache
        if (importError.code === 'MODULE_NOT_FOUND' || importError.message?.includes('Cannot find module')) {
          console.warn('@upstash/redis not installed. Using in-memory cache.');
          this.enabled = true;
          return;
        }
        throw importError;
      }
      
      this.redis = new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL!,
        token: process.env.UPSTASH_REDIS_REST_TOKEN!,
      });
      this.enabled = true;
      console.log('✅ Redis cache initialized');
    } catch (error) {
      console.warn('Redis initialization failed, using memory cache:', error);
      this.enabled = true; // Fallback to memory
    }
  }

  /**
   * Get cached value
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.enabled) return null;

    try {
      if (this.redis) {
        const value = await this.redis.get(key);
        return value as T | null;
      } else {
        // Memory cache fallback
        const cached = this.memoryCache.get(key);
        if (cached && cached.expires > Date.now()) {
          return cached.data as T;
        }
        // Clean up expired entry
        if (cached) {
          this.memoryCache.delete(key);
        }
        return null;
      }
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  /**
   * Set cached value
   */
  async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    if (!this.enabled) return;

    const ttl = options.ttl || 300; // Default 5 minutes

    try {
      if (this.redis) {
        await this.redis.set(key, value, { ex: ttl });
      } else {
        // Memory cache fallback
        this.memoryCache.set(key, {
          data: value,
          expires: Date.now() + ttl * 1000,
        });
        // Clean up old entries periodically
        if (this.memoryCache.size > 1000) {
          this.cleanupMemoryCache();
        }
      }
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }

  /**
   * Delete cached value
   */
  async del(key: string): Promise<void> {
    if (!this.enabled) return;

    try {
      if (this.redis) {
        await this.redis.del(key);
      } else {
        this.memoryCache.delete(key);
      }
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  /**
   * Invalidate cache by tags
   */
  async invalidateTags(tags: string[]): Promise<void> {
    if (!this.enabled || !this.redis) return;

    try {
      // For Redis, we'd need to maintain a tag->keys mapping
      // For simplicity, we'll use pattern matching
      for (const tag of tags) {
        const pattern = `tag:${tag}:*`;
        // Note: This requires SCAN which Upstash Redis supports
        // For now, we'll use a simpler approach with known patterns
        await this.del(`tag:${tag}`);
      }
    } catch (error) {
      console.error('Cache invalidation error:', error);
    }
  }

  /**
   * Clean up expired memory cache entries
   */
  private cleanupMemoryCache() {
    const now = Date.now();
    for (const [key, value] of this.memoryCache.entries()) {
      if (value.expires <= now) {
        this.memoryCache.delete(key);
      }
    }
  }

  /**
   * Generate cache key from parts
   */
  static key(...parts: (string | number | null | undefined)[]): string {
    return parts.filter(Boolean).join(':');
  }
}

// Singleton instance
export const cache = new CacheManager();

/**
 * Cache decorator for API routes
 */
export async function withCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CacheOptions = {}
): Promise<T> {
  // Try to get from cache
  const cached = await cache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // Fetch fresh data
  const data = await fetcher();

  // Cache it
  await cache.set(key, data, options);

  return data;
}
