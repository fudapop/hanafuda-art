import { describe, expect, it, vi } from 'vitest'
import { apiHeaders, createTestApp, TEST_UID } from './helpers.js'

describe('Firebase ID token auth middleware', () => {
  it('returns 401 when Authorization is missing', async () => {
    const app = createTestApp()
    const headers = apiHeaders()
    delete headers.Authorization

    const response = await app.request('/api/v1/me', { headers })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'missing_authorization' })
  })

  it('returns 401 when Authorization is malformed', async () => {
    const app = createTestApp()
    const response = await app.request('/api/v1/me', {
      headers: apiHeaders({ Authorization: 'Token valid-id-token' }),
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'malformed_authorization' })
  })

  it('returns 401 when the bearer token is empty', async () => {
    const app = createTestApp()
    const response = await app.request('/api/v1/me', {
      headers: apiHeaders({ Authorization: 'Bearer ' }),
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'malformed_authorization' })
  })

  it('returns 401 when the ID token is invalid or expired', async () => {
    const verifyIdToken = vi.fn(async () => {
      throw new Error('Firebase ID token has expired')
    })
    const app = createTestApp({ verifyIdToken })

    const response = await app.request('/api/v1/me', {
      headers: apiHeaders({ Authorization: 'Bearer expired-token' }),
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'invalid_id_token' })
    expect(verifyIdToken).toHaveBeenCalledWith('expired-token')
  })

  it('attaches the verified user for a valid token', async () => {
    const app = createTestApp()
    const response = await app.request('/api/v1/me', { headers: apiHeaders() })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      uid: TEST_UID,
      email: 'player@example.com',
    })
  })
})
