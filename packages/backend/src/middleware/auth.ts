import type { MiddlewareHandler } from 'hono'
import type { AppEnv, AuthUser, IdTokenVerifier } from '../types.js'

const BEARER_PREFIX = 'Bearer '

/**
 * Verifies `Authorization: Bearer <Firebase ID token>` and attaches the user.
 *
 * @param verifyIdToken - ID token verifier, usually the Admin SDK
 * @returns Hono middleware
 */
export function authMiddleware(verifyIdToken: IdTokenVerifier): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const header = c.req.header('Authorization')
    if (!header) {
      return c.json({ error: 'missing_authorization' }, 401)
    }

    if (!header.startsWith(BEARER_PREFIX)) {
      return c.json({ error: 'malformed_authorization' }, 401)
    }

    const token = header.slice(BEARER_PREFIX.length).trim()
    if (!token) {
      return c.json({ error: 'malformed_authorization' }, 401)
    }

    try {
      const decoded = await verifyIdToken(token)
      const user: AuthUser = {
        uid: decoded.uid,
        email: decoded.email,
        emailVerified: decoded.email_verified,
      }
      c.set('user', user)
    } catch {
      return c.json({ error: 'invalid_id_token' }, 401)
    }

    await next()
  }
}
