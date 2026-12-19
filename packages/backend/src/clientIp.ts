import type { Context } from 'hono'

/**
 * Returns the client IP for rate limiting.
 *
 * Cloud Run sets `X-Forwarded-For`. The left-most hop is the original client.
 *
 * @param c - Hono request context
 * @returns Client IP, or `unknown` when none is available
 */
export function getClientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for')
  if (forwarded) {
    const firstHop = forwarded.split(',')[0]?.trim()
    if (firstHop) return firstHop
  }

  const realIp = c.req.header('x-real-ip')?.trim()
  if (realIp) return realIp

  return 'unknown'
}
