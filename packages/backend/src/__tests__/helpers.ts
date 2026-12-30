import type { DecodedIdToken } from 'firebase-admin/auth'
import { createApp, type CreateAppOptions } from '../app.js'
import { loadConfig, type AppConfig } from '../env.js'
import { createMemoryLeaderboardStore } from '../leaderboardStore.js'
import type { AppCheckClaims } from '../types.js'

export const TEST_ORIGIN = 'https://newhanafuda.art'
export const TEST_UID = 'user-123'

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...loadConfig({
      NODE_ENV: 'test',
      PORT: '8080',
    }),
    ...overrides,
    rateLimit: {
      max: 60,
      windowMs: 60_000,
      ...overrides.rateLimit,
    },
  }
}

export function decodedToken(overrides: Partial<DecodedIdToken> = {}): DecodedIdToken {
  return {
    uid: TEST_UID,
    email: 'player@example.com',
    email_verified: true,
    aud: 'new-hanafuda',
    auth_time: 1,
    exp: 9_999_999_999,
    firebase: { identities: {}, sign_in_provider: 'google.com' },
    iat: 1,
    iss: 'https://securetoken.google.com/new-hanafuda',
    sub: TEST_UID,
    ...overrides,
  }
}

export function createTestApp(options: CreateAppOptions = {}) {
  const verifyIdToken =
    options.verifyIdToken ??
    (async (token: string) => {
      if (token !== 'valid-id-token') {
        throw new Error('invalid token')
      }
      return decodedToken()
    })

  const verifyAppCheckToken =
    options.verifyAppCheckToken ??
    (async (token: string): Promise<AppCheckClaims> => {
      if (token !== 'valid-app-check') {
        throw new Error('invalid app check')
      }
      return { appId: '1:938327095699:web:test' }
    })

  return createApp({
    config: options.config ?? testConfig(),
    verifyIdToken,
    verifyAppCheckToken,
    rateLimitStore: options.rateLimitStore,
    leaderboardStore: options.leaderboardStore ?? createMemoryLeaderboardStore(),
  })
}

export function apiHeaders(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    Origin: TEST_ORIGIN,
    Authorization: 'Bearer valid-id-token',
    'X-Firebase-AppCheck': 'valid-app-check',
    'X-Forwarded-For': '203.0.113.10',
    ...overrides,
  }
}
