import { describe, expect, it } from 'vitest'
import { MAX_LEADERBOARD_BODY_BYTES } from '../leaderboard.js'
import { createMemoryLeaderboardStore } from '../leaderboardStore.js'
import { apiHeaders, createTestApp, TEST_ORIGIN, TEST_UID } from './helpers.js'

const validBody = {
  username: 'Ada',
  avatar: '/avatars/flat-crane.webp',
  isGuest: false,
  record: { win: 2, loss: 1, draw: 0, coins: 600 },
}

function jsonHeaders(overrides: Record<string, string> = {}) {
  return apiHeaders({ 'Content-Type': 'application/json', ...overrides })
}

describe('PUT /api/leaderboard/me', () => {
  it('requires a Firebase ID token and App Check', async () => {
    const app = createTestApp()

    const missingAuth = apiHeaders({ 'Content-Type': 'application/json' })
    delete missingAuth.Authorization
    expect(
      (
        await app.request('/api/leaderboard/me', {
          method: 'PUT',
          headers: missingAuth,
          body: JSON.stringify(validBody),
        })
      ).status,
    ).toBe(401)

    const missingAppCheck = apiHeaders({ 'Content-Type': 'application/json' })
    delete missingAppCheck['X-Firebase-AppCheck']
    const appCheckResponse = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: missingAppCheck,
      body: JSON.stringify(validBody),
    })
    expect(appCheckResponse.status).toBe(401)
    expect(await appCheckResponse.json()).toEqual({ error: 'missing_app_check_token' })
  })

  it('rejects an invalid payload', async () => {
    const app = createTestApp()
    const response = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({ ...validBody, username: '' }),
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_payload' })
  })

  it('rejects a body larger than the leaderboard cap', async () => {
    const app = createTestApp()
    const oversized = `${JSON.stringify(validBody)}${'x'.repeat(MAX_LEADERBOARD_BODY_BYTES)}`
    const response = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders({ 'Content-Length': String(oversized.length) }),
      body: oversized,
    })

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'payload_too_large' })
  })

  it('saves derived fields from the token uid and ignores a body uid', async () => {
    const store = createMemoryLeaderboardStore()
    const app = createTestApp({ leaderboardStore: store })

    const response = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(validBody),
    })

    expect(response.status).toBe(200)
    const body = (await response.json()) as Record<string, unknown>
    expect(body).toMatchObject({
      uid: TEST_UID,
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
      totalGames: 3,
      winRate: (2 / 3) * 100,
      hasGames: true,
      meetsMinGames: false,
    })
    expect(typeof body.lastUpdated).toBe('string')
    expect(store.entries.get(TEST_UID)?.uid).toBe(TEST_UID)
  })

  it('recomputes derived fields even if a follow-up write changes the record', async () => {
    const store = createMemoryLeaderboardStore()
    const app = createTestApp({ leaderboardStore: store })

    await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 49, loss: 0, draw: 0, coins: 500 },
      }),
    })

    const response = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 50, loss: 0, draw: 0, coins: 600 },
      }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      totalGames: 50,
      winRate: 100,
      hasGames: true,
      meetsMinGames: true,
    })
  })

  it('rejects a fabricated jump and accepts a profile-matched backfill', async () => {
    const store = createMemoryLeaderboardStore()
    store.entries.set(TEST_UID, {
      uid: TEST_UID,
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 10, loss: 8, draw: 2, coins: 1000 },
      totalGames: 20,
      winRate: 50,
      hasGames: true,
      meetsMinGames: false,
      lastUpdated: new Date('2026-01-01T00:00:00Z'),
    })
    const app = createTestApp({ leaderboardStore: store })

    const jumped = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 10_000, loss: 8, draw: 2, coins: 1000 },
      }),
    })
    expect(jumped.status).toBe(409)
    expect(await jumped.json()).toEqual({ error: 'record_out_of_bounds' })

    store.profiles.set(TEST_UID, {
      record: { win: 400, loss: 200, draw: 20, coins: 49_500 },
      designs: { unlocked: ['a', 'b', 'c', 'd'] },
    })
    const synced = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 400, loss: 200, draw: 20, coins: 50_000 },
      }),
    })
    expect(synced.status).toBe(200)
    expect(await synced.json()).toMatchObject({
      record: { win: 400, loss: 200, draw: 20, coins: 50_000 },
      totalGames: 620,
      meetsMinGames: true,
    })
  })

  it('applies rate limiting', async () => {
    const { testConfig } = await import('./helpers.js')
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 1, windowMs: 60_000 } }),
    })
    const headers = jsonHeaders()

    expect(
      (
        await app.request('/api/leaderboard/me', {
          method: 'PUT',
          headers,
          body: JSON.stringify(validBody),
        })
      ).status,
    ).toBe(200)

    const limited = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers,
      body: JSON.stringify(validBody),
    })
    expect(limited.status).toBe(429)
  })
})

describe('DELETE /api/leaderboard/me', () => {
  it('requires auth and App Check', async () => {
    const app = createTestApp()
    const headers = apiHeaders()
    delete headers.Authorization

    const response = await app.request('/api/leaderboard/me', { method: 'DELETE', headers })
    expect(response.status).toBe(401)
  })

  it('deletes the caller row and is idempotent', async () => {
    const store = createMemoryLeaderboardStore()
    const app = createTestApp({ leaderboardStore: store })

    await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(validBody),
    })
    expect(store.entries.has(TEST_UID)).toBe(true)

    const first = await app.request('/api/leaderboard/me', {
      method: 'DELETE',
      headers: apiHeaders(),
    })
    expect(first.status).toBe(204)
    expect(store.entries.has(TEST_UID)).toBe(false)

    const second = await app.request('/api/leaderboard/me', {
      method: 'DELETE',
      headers: apiHeaders(),
    })
    expect(second.status).toBe(204)
  })

  it('keeps progression bounds after delete so losses cannot be erased', async () => {
    const store = createMemoryLeaderboardStore()
    store.profiles.set(TEST_UID, {
      record: { win: 0, loss: 0, draw: 0, coins: 500 },
    })
    const app = createTestApp({ leaderboardStore: store })

    const published = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 0, loss: 100, draw: 0, coins: 500 },
      }),
    })
    expect(published.status).toBe(200)

    const deleted = await app.request('/api/leaderboard/me', {
      method: 'DELETE',
      headers: apiHeaders(),
    })
    expect(deleted.status).toBe(204)
    expect(store.entries.has(TEST_UID)).toBe(false)
    expect(store.bounds.get(TEST_UID)).toEqual({ win: 0, loss: 100, draw: 0, coins: 500 })

    store.entries.set(TEST_UID, {
      uid: TEST_UID,
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 4, loss: 80, draw: 1, coins: 700 },
      totalGames: 85,
      winRate: (4 / 85) * 100,
      hasGames: true,
      meetsMinGames: true,
      lastUpdated: new Date('2026-01-01T00:00:00Z'),
    })
    store.bounds.delete(TEST_UID)

    const deletedLegacy = await app.request('/api/leaderboard/me', {
      method: 'DELETE',
      headers: apiHeaders(),
    })
    expect(deletedLegacy.status).toBe(204)
    expect(store.bounds.get(TEST_UID)).toEqual({ win: 4, loss: 80, draw: 1, coins: 700 })

    const rewritten = await app.request('/api/leaderboard/me', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({
        ...validBody,
        record: { win: 500, loss: 0, draw: 0, coins: 500 },
      }),
    })
    expect(rewritten.status).toBe(409)
    expect(await rewritten.json()).toEqual({ error: 'record_out_of_bounds' })
  })
})

describe('leaderboard CORS preflight', () => {
  it('allows PUT and DELETE with auth and App Check headers', async () => {
    const app = createTestApp()

    for (const method of ['PUT', 'DELETE'] as const) {
      const response = await app.request('/api/leaderboard/me', {
        method: 'OPTIONS',
        headers: {
          Origin: TEST_ORIGIN,
          'Access-Control-Request-Method': method,
          'Access-Control-Request-Headers': 'Authorization,Content-Type,X-Firebase-AppCheck',
        },
      })

      expect(response.status).toBe(204)
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(TEST_ORIGIN)
      const allowedMethods = response.headers.get('Access-Control-Allow-Methods') ?? ''
      expect(allowedMethods).toContain(method)
      const allowedHeaders = response.headers.get('Access-Control-Allow-Headers')?.toLowerCase() ?? ''
      expect(allowedHeaders).toContain('authorization')
      expect(allowedHeaders).toContain('content-type')
      expect(allowedHeaders).toContain('x-firebase-appcheck')
    }
  })
})
