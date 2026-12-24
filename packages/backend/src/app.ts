/**
 * @fileoverview Hono application factory for the Cloud Run API.
 *
 * `/api/health` stays public for Cloud Run probes. `/api/v1/*` runs CORS,
 * rate limiting, App Check, and Firebase ID token auth so Phase 2 routes
 * can mount on the same stack.
 */

import { Hono } from 'hono'
import { loadConfig, type AppConfig } from './env.js'
import { verifyAppCheckToken, verifyIdToken } from './firebase.js'
import { appCheckMiddleware } from './middleware/appCheck.js'
import { authMiddleware } from './middleware/auth.js'
import { corsMiddleware } from './middleware/cors.js'
import { rateLimitMiddleware, type RateLimitStore } from './middleware/rateLimit.js'
import type { AppCheckVerifier, AppEnv, IdTokenVerifier } from './types.js'

export type CreateAppOptions = {
  config?: AppConfig
  verifyIdToken?: IdTokenVerifier
  verifyAppCheckToken?: AppCheckVerifier
  rateLimitStore?: RateLimitStore
}

/**
 * Builds the API application.
 *
 * Landing-page static files are not served here. This process is the
 * `api.fudapop.com` Cloud Run service; `packages/landing` stays a separate
 * static site.
 *
 * @param options - Config and optional test doubles for Firebase verification
 * @returns Configured Hono app
 */
export function createApp(options: CreateAppOptions = {}): Hono<AppEnv> {
  const config = options.config ?? loadConfig()
  const verifyToken = options.verifyIdToken ?? ((token) => verifyIdToken(token, config.projectId))
  const verifyAppCheck =
    options.verifyAppCheckToken ?? ((token) => verifyAppCheckToken(token, config.projectId))

  const app = new Hono<AppEnv>()

  app.use('/api/*', corsMiddleware(config.allowedOrigins))

  app.get('/api/health', (c) => {
    return c.json({ status: 'ok', timestamp: new Date().toISOString() })
  })

  const v1 = new Hono<AppEnv>()
  // Limit by IP before Firebase verification so unauthenticated floods are capped.
  v1.use('*', rateLimitMiddleware(config.rateLimit, options.rateLimitStore))
  v1.use('*', appCheckMiddleware(verifyAppCheck, config.appCheckDisabled))
  v1.use('*', authMiddleware(verifyToken))
  // After auth, a second pass keys the same window by verified uid.
  v1.use('*', rateLimitMiddleware(config.rateLimit, options.rateLimitStore))

  v1.get('/me', (c) => {
    const user = c.get('user')
    return c.json({
      uid: user?.uid,
      email: user?.email ?? null,
    })
  })

  app.route('/api/v1', v1)

  app.notFound((c) => c.json({ error: 'not_found' }, 404))

  return app
}
