// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_API_BASE_URL, apiFetch, getApiAuthHeaders, resolveApiBaseUrl } from '../apiClient'

const getIdToken = vi.fn()
const currentUser = { getIdToken }

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({ currentUser })),
}))

vi.mock('firebase/app-check', () => ({
  getToken: vi.fn(),
}))

vi.mock('vuefire', () => ({
  useAppCheck: vi.fn(() => ({ name: 'test-app-check' })),
}))

describe('resolveApiBaseUrl', () => {
  it('uses the Cloud Run default when the value is missing or blank', () => {
    expect(resolveApiBaseUrl(undefined)).toBe(DEFAULT_API_BASE_URL)
    expect(resolveApiBaseUrl('')).toBe(DEFAULT_API_BASE_URL)
    expect(resolveApiBaseUrl('   ')).toBe(DEFAULT_API_BASE_URL)
  })

  it('strips a trailing slash from a configured origin', () => {
    expect(resolveApiBaseUrl('http://localhost:8080/')).toBe('http://localhost:8080')
  })
})

describe('getApiAuthHeaders', () => {
  beforeEach(() => {
    getIdToken.mockReset()
    getIdToken.mockResolvedValue('id-token')
  })

  it('sends the Firebase ID token and App Check token', async () => {
    const { getToken } = await import('firebase/app-check')
    vi.mocked(getToken).mockResolvedValueOnce({ token: 'app-check-token' } as any)

    await expect(getApiAuthHeaders()).resolves.toEqual({
      Authorization: 'Bearer id-token',
      'X-Firebase-AppCheck': 'app-check-token',
    })
  })

  it('throws when nobody is signed in', async () => {
    const { getAuth } = await import('firebase/auth')
    vi.mocked(getAuth).mockReturnValueOnce({ currentUser: null } as any)

    await expect(getApiAuthHeaders()).rejects.toThrow('missing_auth_user')
  })

  it('throws when App Check has not been initialized', async () => {
    const { useAppCheck } = await import('vuefire')
    vi.mocked(useAppCheck).mockReturnValueOnce(undefined as any)

    await expect(getApiAuthHeaders()).rejects.toThrow('missing_app_check')
  })
})

describe('apiFetch', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    getIdToken.mockReset()
    getIdToken.mockResolvedValue('id-token')
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('calls the configured origin with auth headers', async () => {
    const { getToken } = await import('firebase/app-check')
    vi.mocked(getToken).mockResolvedValueOnce({ token: 'app-check-token' } as any)
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))

    const response = await apiFetch('/api/leaderboard/me', {
      method: 'DELETE',
      baseUrl: 'http://localhost:8080/',
    })

    expect(response.status).toBe(204)
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:8080/api/leaderboard/me')
    const headers = init.headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer id-token')
    expect(headers.get('X-Firebase-AppCheck')).toBe('app-check-token')
  })
})
