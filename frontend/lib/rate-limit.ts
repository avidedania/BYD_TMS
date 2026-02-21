/**
 * Login rate limiting: 5 attempts per 15 minutes per identifier (email:role or IP).
 * Uses Upstash Redis when configured; otherwise in-memory (per-instance).
 */

const WINDOW_SEC = 15 * 60; // 15 minutes
const MAX_ATTEMPTS = 5;

let redis: { incr: (k: string) => Promise<number>; expire: (k: string, s: number) => Promise<unknown> } | null = null;
const memoryCounts = new Map<string, { count: number; resetAt: number }>();

async function getRedis(): Promise<{ incr: (k: string) => Promise<number>; expire: (k: string, s: number) => Promise<unknown> } | null> {
  if (redis) return redis;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) return null;
  try {
    const mod = await import('@upstash/redis');
    const client = new mod.Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
    redis = client;
    return redis;
  } catch {
    return null;
  }
}

/**
 * Check and consume one login attempt. Returns true if rate limited (too many attempts).
 */
export async function isLoginRateLimited(identifier: string): Promise<boolean> {
  const key = `login:${identifier}`;
  const r = await getRedis();

  if (r) {
    const n = await r.incr(key);
    if (n === 1) await r.expire(key, WINDOW_SEC);
    return n > MAX_ATTEMPTS;
  }

  const now = Date.now();
  const entry = memoryCounts.get(key);
  if (!entry) {
    memoryCounts.set(key, { count: 1, resetAt: now + WINDOW_SEC * 1000 });
    return false;
  }
  if (now >= entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + WINDOW_SEC * 1000;
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}
