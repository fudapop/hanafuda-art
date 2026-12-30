import { describe, expect, it } from 'vitest'
import { DEFAULT_ALLOWED_ORIGINS } from '../env.js'
import { createTestApp, TEST_ORIGIN } from './helpers.js'

describe('CORS', () => {
  it('allows configured production origins', async () => {
    const app = createTestApp()
    const response = await app.request('/api/health', {
      headers: { Origin: TEST_ORIGIN },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(TEST_ORIGIN)
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBe('true')
    const exposed = response.headers.get('Access-Control-Expose-Headers')?.toLowerCase() ?? ''
    expect(exposed).toContain('retry-after')
    expect(exposed).toContain('x-ratelimit-limit')
    expect(exposed).toContain('x-ratelimit-remaining')
    expect(exposed).toContain('x-ratelimit-reset')
  })

  it('allows the www.newhanafuda.art origin by default', async () => {
    const app = createTestApp()
    const response = await app.request('/api/health', {
      headers: { Origin: 'https://www.newhanafuda.art' },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://www.newhanafuda.art')
  })

  it('allows the play.fudapop.com origin by default', async () => {
    const app = createTestApp()
    const response = await app.request('/api/health', {
      headers: { Origin: 'https://play.fudapop.com' },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://play.fudapop.com')
  })

  it('allows local frontend origins by default', async () => {
    expect(DEFAULT_ALLOWED_ORIGINS).toContain('http://localhost:8888')
    const app = createTestApp()
    const response = await app.request('/api/health', {
      headers: { Origin: 'http://localhost:8888' },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:8888')
  })

  it('rejects a disallowed browser origin', async () => {
    const app = createTestApp()
    const response = await app.request('/api/health', {
      headers: { Origin: 'https://evil.example' },
    })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'origin_not_allowed' })
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('answers preflight for an allowed origin', async () => {
    const app = createTestApp()
    const response = await app.request('/api/v1/me', {
      method: 'OPTIONS',
      headers: {
        Origin: TEST_ORIGIN,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'Authorization,X-Firebase-AppCheck',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(TEST_ORIGIN)
    expect(response.headers.get('Access-Control-Allow-Headers')?.toLowerCase()).toContain(
      'authorization',
    )
  })

  it('answers preflight for PUT and DELETE', async () => {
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
      expect(response.headers.get('Access-Control-Allow-Methods')).toContain(method)
    }
  })

  it('answers leaderboard preflight for the www.newhanafuda.art origin', async () => {
    const app = createTestApp()
    const response = await app.request('/api/leaderboard/me', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://www.newhanafuda.art',
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'Authorization,Content-Type,X-Firebase-AppCheck',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://www.newhanafuda.art')
  })
})
