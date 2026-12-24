import type { MiddlewareHandler } from 'hono'
import { getClientIp } from '../clientIp.js'
import type { RateLimitConfig } from '../env.js'
import type { AppEnv } from '../types.js'

type Bucket = {
  count: number
  resetAt: number
}

export type RateLimitStore = Map<string, Bucket>

/**
 * Creates an in-memory fixed-window rate limiter.
 *
 * Counters live on the instance. Cloud Run may run several instances, so
 * this is a per-instance guard rather than a global quota.
 *
 * Authenticated requests are keyed by Firebase `uid`. Other requests fall
 * back to client IP.
 *
 * @param config - Window size and request cap
 * @param store - Optional store, mainly for tests
 * @returns Hono middleware
 */
export function rateLimitMiddleware(
  config: RateLimitConfig,
  store: RateLimitStore = new Map(),
): MiddlewareHandler<AppEnv> {
  let lastPruneAt = 0

  return async (c, next) => {
    const now = Date.now()
    if (now - lastPruneAt >= config.windowMs) {
      pruneExpired(store, now)
      lastPruneAt = now
    }

    const uid = c.get('user')?.uid
    const key = uid ? `uid:${uid}` : `ip:${getClientIp(c)}`
    const existing = store.get(key)
    const bucket =
      existing && existing.resetAt > now
        ? existing
        : { count: 0, resetAt: now + config.windowMs }

    bucket.count += 1
    store.set(key, bucket)

    const remaining = Math.max(0, config.max - bucket.count)
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))

    c.header('X-RateLimit-Limit', String(config.max))
    c.header('X-RateLimit-Remaining', String(remaining))
    c.header('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)))

    if (bucket.count > config.max) {
      c.header('Retry-After', String(retryAfterSec))
      return c.json({ error: 'rate_limited' }, 429)
    }

    await next()
  }
}

/**
 * Drops expired windows so the map cannot grow without bound.
 *
 * @param store - In-memory counters
 * @param now - Current epoch milliseconds
 */
function pruneExpired(store: RateLimitStore, now: number): void {
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key)
  }
}
