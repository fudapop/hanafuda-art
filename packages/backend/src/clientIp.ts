import type { Context } from 'hono'

/**
 * Returns the client IP for rate limiting.
 *
 * Cloud Run appends the address it observed as the last `X-Forwarded-For`
 * hop. Earlier hops can be supplied by the caller and must not be trusted.
 *
 * @param c - Hono request context
 * @returns Client IP, or `unknown` when none is available
 */
export function getClientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for')
  if (forwarded) {
    const hops = forwarded
      .split(',')
      .map((hop) => hop.trim())
      .filter((hop) => hop.length > 0)
    const trustedHop = hops.at(-1)
    if (trustedHop) return trustedHop
  }

  return 'unknown'
}
