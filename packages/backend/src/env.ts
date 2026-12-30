/**
 * @fileoverview Runtime configuration for the Cloud Run API.
 *
 * Reads process environment variables and applies production safeguards.
 * App Check can be disabled only for local development and tests.
 */

export const DEFAULT_ALLOWED_ORIGINS = [
  'https://newhanafuda.art',
  'https://www.newhanafuda.art',
  'https://play.fudapop.com',
  'http://localhost:8888',
  'http://127.0.0.1:8888',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const

export type RateLimitConfig = {
  max: number
  windowMs: number
}

export type AppConfig = {
  port: number
  hostname: string
  nodeEnv: string
  isProduction: boolean
  allowedOrigins: string[]
  appCheckDisabled: boolean
  projectId: string
  rateLimit: RateLimitConfig
}

/**
 * Returns true when this process must enforce production security defaults.
 *
 * Cloud Run always sets `K_SERVICE`, even if `NODE_ENV` is missing.
 *
 * @param env - Environment map, usually `process.env`
 * @returns Whether App Check bypass and similar opt-outs are forbidden
 */
export function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'production' || Boolean(env.K_SERVICE)
}

/**
 * Parses a positive integer environment value.
 *
 * @param value - Raw environment string
 * @param fallback - Value used when `value` is missing or invalid
 * @returns A positive integer
 */
function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return parsed
}

/**
 * Splits a comma-separated origin list.
 *
 * @param value - Raw `CORS_ALLOWED_ORIGINS` value
 * @returns Trimmed origins, or the built-in defaults when unset
 */
export function parseAllowedOrigins(value: string | undefined): string[] {
  if (!value || !value.trim()) return [...DEFAULT_ALLOWED_ORIGINS]
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
}

/**
 * Loads API configuration from the environment.
 *
 * @param env - Environment map, usually `process.env`
 * @returns Parsed configuration
 * @throws If App Check is disabled in production
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const isProduction = isProductionRuntime(env)
  const appCheckDisabled = env.APP_CHECK_DISABLED === 'true'

  if (isProduction && appCheckDisabled) {
    throw new Error('APP_CHECK_DISABLED cannot be enabled in production')
  }

  return {
    port: parsePositiveInt(env.PORT, 8080),
    hostname: '0.0.0.0',
    nodeEnv: env.NODE_ENV ?? 'development',
    isProduction,
    allowedOrigins: parseAllowedOrigins(env.CORS_ALLOWED_ORIGINS),
    appCheckDisabled: appCheckDisabled && !isProduction,
    projectId:
      env.GOOGLE_CLOUD_PROJECT || env.GCLOUD_PROJECT || env.FIREBASE_PROJECT_ID || 'new-hanafuda',
    rateLimit: {
      max: parsePositiveInt(env.RATE_LIMIT_MAX, 60),
      windowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000),
    },
  }
}
