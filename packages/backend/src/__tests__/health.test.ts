import { describe, expect, it } from 'vitest'
import { createTestApp } from './helpers.js'

describe('GET /api/health', () => {
  it('returns ok without auth or App Check', async () => {
    const app = createTestApp()
    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    const body = (await response.json()) as { status: string; timestamp: string }
    expect(body.status).toBe('ok')
    expect(Date.parse(body.timestamp)).not.toBeNaN()
  })

  it('does not serve the landing page', async () => {
    const app = createTestApp()
    const response = await app.request('/')

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'not_found' })
  })
})
