import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { getClientIp } from '../clientIp.js'

async function ipFromHeaders(headers: Record<string, string>): Promise<string> {
  const app = new Hono()
  app.get('/', (c) => c.text(getClientIp(c)))
  const response = await app.request('/', { headers })
  return response.text()
}

describe('getClientIp', () => {
  it('uses the last X-Forwarded-For hop appended by Cloud Run', async () => {
    await expect(
      ipFromHeaders({ 'X-Forwarded-For': '192.0.2.1, 198.51.100.2, 203.0.113.10' }),
    ).resolves.toBe('203.0.113.10')
  })

  it('does not trust a caller-supplied X-Real-IP header', async () => {
    await expect(ipFromHeaders({ 'X-Real-IP': '192.0.2.1' })).resolves.toBe('unknown')
  })
})
