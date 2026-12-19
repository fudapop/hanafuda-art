import type { MiddlewareHandler } from 'hono'
import { cors } from 'hono/cors'
import type { AppEnv } from '../types.js'

const ALLOWED_HEADERS = ['Authorization', 'Content-Type', 'X-Firebase-AppCheck']
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
const EXPOSED_HEADERS = [
  'Retry-After',
  'X-RateLimit-Limit',
  'X-RateLimit-Remaining',
  'X-RateLimit-Reset',
]

/**
 * Restricts browser calls to `/api/*` to the configured origin list.
 *
 * Requests without an `Origin` header (Cloud Run health checks, curl) pass
 * through. A present but disallowed origin receives `403`.
 *
 * @param allowedOrigins - Exact origins permitted to call the API
 * @returns Hono middleware
 */
export function corsMiddleware(allowedOrigins: string[]): MiddlewareHandler<AppEnv> {
  const allowed = new Set(allowedOrigins)
  const corsHandler = cors({
    origin: (origin) => (allowed.has(origin) ? origin : ''),
    allowHeaders: ALLOWED_HEADERS,
    allowMethods: ALLOWED_METHODS,
    exposeHeaders: EXPOSED_HEADERS,
    credentials: true,
    maxAge: 600,
  })

  return async (c, next) => {
    const origin = c.req.header('Origin')
    if (origin && !allowed.has(origin)) {
      return c.json({ error: 'origin_not_allowed' }, 403)
    }
    return corsHandler(c, next)
  }
}
