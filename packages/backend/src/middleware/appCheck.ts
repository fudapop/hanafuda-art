import type { MiddlewareHandler } from 'hono'
import type { AppCheckVerifier, AppEnv } from '../types.js'

const APP_CHECK_HEADER = 'X-Firebase-AppCheck'

/**
 * Verifies the Firebase App Check token on protected routes.
 *
 * @param verifyToken - App Check verifier, usually the Admin SDK
 * @param disabled - When true, skip verification (local development and tests only)
 * @returns Hono middleware
 */
export function appCheckMiddleware(
  verifyToken: AppCheckVerifier,
  disabled: boolean,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (disabled) {
      await next()
      return
    }

    const token = c.req.header(APP_CHECK_HEADER)?.trim()
    if (!token) {
      return c.json({ error: 'missing_app_check_token' }, 401)
    }

    try {
      const claims = await verifyToken(token)
      c.set('appCheck', claims)
    } catch {
      return c.json({ error: 'invalid_app_check_token' }, 401)
    }

    await next()
  }
}
