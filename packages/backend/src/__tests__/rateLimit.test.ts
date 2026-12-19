import { describe, expect, it } from 'vitest'
import { apiHeaders, createTestApp, testConfig } from './helpers.js'

describe('rate limiting', () => {
  it('returns 429 with Retry-After after the configured max', async () => {
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 2, windowMs: 60_000 } }),
    })
    const headers = apiHeaders()

    expect((await app.request('/api/v1/me', { headers })).status).toBe(200)
    expect((await app.request('/api/v1/me', { headers })).status).toBe(200)

    const limited = await app.request('/api/v1/me', { headers })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toEqual({ error: 'rate_limited' })
    expect(limited.headers.get('Retry-After')).toMatch(/^\d+$/)
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0)
  })

  it('keys authenticated traffic by uid across different client IPs', async () => {
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 2, windowMs: 60_000 } }),
    })

    expect(
      (
        await app.request('/api/v1/me', {
          headers: apiHeaders({ 'X-Forwarded-For': '203.0.113.10' }),
        })
      ).status,
    ).toBe(200)
    expect(
      (
        await app.request('/api/v1/me', {
          headers: apiHeaders({ 'X-Forwarded-For': '203.0.113.11' }),
        })
      ).status,
    ).toBe(200)

    const limited = await app.request('/api/v1/me', {
      headers: apiHeaders({ 'X-Forwarded-For': '203.0.113.12' }),
    })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('Retry-After')).toBeTruthy()
  })

  it('does not let a caller rotate a spoofed X-Forwarded-For prefix', async () => {
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 1, windowMs: 60_000 } }),
    })

    const first = await app.request('/api/v1/me', {
      headers: {
        Origin: 'https://newhanafuda.art',
        'X-Forwarded-For': '192.0.2.1, 203.0.113.50',
      },
    })
    expect(first.status).toBe(401)

    const limited = await app.request('/api/v1/me', {
      headers: {
        Origin: 'https://newhanafuda.art',
        'X-Forwarded-For': '198.51.100.9, 203.0.113.50',
      },
    })
    expect(limited.status).toBe(429)
  })

  it('falls back to client IP when the request is not authenticated', async () => {
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 1, windowMs: 60_000 } }),
    })
    const headers = {
      Origin: 'https://newhanafuda.art',
      'X-Forwarded-For': '198.51.100.20',
    }

    const first = await app.request('/api/v1/me', { headers })
    expect(first.status).toBe(401)

    const limited = await app.request('/api/v1/me', { headers })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('Retry-After')).toBeTruthy()
  })

  it('does not rate limit /api/health', async () => {
    const app = createTestApp({
      config: testConfig({ rateLimit: { max: 1, windowMs: 60_000 } }),
    })

    expect((await app.request('/api/health')).status).toBe(200)
    expect((await app.request('/api/health')).status).toBe(200)
    expect((await app.request('/api/health')).status).toBe(200)
  })
})
