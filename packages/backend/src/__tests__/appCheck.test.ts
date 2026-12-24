import { describe, expect, it, vi } from 'vitest'
import { loadConfig } from '../env.js'
import { apiHeaders, createTestApp, testConfig } from './helpers.js'

describe('Firebase App Check middleware', () => {
  it('returns 401 when the App Check header is missing', async () => {
    const app = createTestApp()
    const headers = apiHeaders()
    delete headers['X-Firebase-AppCheck']

    const response = await app.request('/api/v1/me', { headers })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'missing_app_check_token' })
  })

  it('returns 401 when the App Check token is invalid', async () => {
    const verifyAppCheckToken = vi.fn(async () => {
      throw new Error('invalid app check')
    })
    const app = createTestApp({ verifyAppCheckToken })

    const response = await app.request('/api/v1/me', {
      headers: apiHeaders({ 'X-Firebase-AppCheck': 'bad-token' }),
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'invalid_app_check_token' })
    expect(verifyAppCheckToken).toHaveBeenCalledWith('bad-token')
  })

  it('allows a valid App Check token through to auth', async () => {
    const app = createTestApp()
    const response = await app.request('/api/v1/me', { headers: apiHeaders() })

    expect(response.status).toBe(200)
  })

  it('skips verification when APP_CHECK_DISABLED is set outside production', async () => {
    const verifyAppCheckToken = vi.fn(async () => {
      throw new Error('should not be called')
    })
    const app = createTestApp({
      config: testConfig({ appCheckDisabled: true }),
      verifyAppCheckToken,
    })
    const headers = apiHeaders()
    delete headers['X-Firebase-AppCheck']

    const response = await app.request('/api/v1/me', { headers })

    expect(response.status).toBe(200)
    expect(verifyAppCheckToken).not.toHaveBeenCalled()
  })

  it('refuses to disable App Check in production', () => {
    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        APP_CHECK_DISABLED: 'true',
      }),
    ).toThrow(/APP_CHECK_DISABLED/)
  })

  it('refuses to disable App Check on Cloud Run even if NODE_ENV is unset', () => {
    expect(() =>
      loadConfig({
        K_SERVICE: 'hanafuda-api',
        APP_CHECK_DISABLED: 'true',
      }),
    ).toThrow(/APP_CHECK_DISABLED/)
  })
})
