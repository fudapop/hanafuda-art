/**
 * @fileoverview Browser client for the Cloud Run Hanafuda API.
 *
 * Leaderboard writes send a Firebase ID token and an App Check token. The
 * backend origin comes from `runtimeConfig.public.apiBaseUrl`
 * (`NUXT_PUBLIC_API_BASE_URL`).
 *
 * @example
 * ```ts
 * const response = await apiFetch('/api/leaderboard/me', {
 *   method: 'PUT',
 *   headers: { 'Content-Type': 'application/json' },
 *   body: JSON.stringify(payload),
 * })
 * ```
 */

import { getToken } from 'firebase/app-check'
import { getAuth } from 'firebase/auth'
import { useAppCheck } from 'vuefire'

/** Default Cloud Run URL for `hanafuda-api` in us-west4. Domain mapping is deferred. */
export const DEFAULT_API_BASE_URL = 'https://hanafuda-api-6hnqgriqpq-wn.a.run.app'

export type ApiRequestInit = RequestInit & {
  /** Override the configured API origin. Tests pass this explicitly. */
  baseUrl?: string
  /** Require the signed-in Firebase user to match this uid before sending tokens. */
  expectedUid?: string
}

/**
 * Normalize a configured API origin.
 *
 * @param value - Runtime config or env value
 * @returns Origin without a trailing slash
 */
export function resolveApiBaseUrl(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_API_BASE_URL
  const trimmed = value.trim().replace(/\/+$/, '')
  return trimmed || DEFAULT_API_BASE_URL
}

/**
 * Read the API origin from Nuxt public runtime config.
 *
 * @returns Origin without a trailing slash
 */
export function getApiBaseUrl(): string {
  try {
    const config = useRuntimeConfig()
    return resolveApiBaseUrl(config.public.apiBaseUrl)
  } catch {
    return DEFAULT_API_BASE_URL
  }
}

/**
 * Build the Firebase ID token and App Check headers required by protected API routes.
 *
 * @param expectedUid - When set, refuse to issue headers for a different signed-in user
 * @returns Headers including `Authorization` and `X-Firebase-AppCheck`
 * @throws If there is no signed-in user, the uid does not match, or either token cannot be issued
 */
export async function getApiAuthHeaders(expectedUid?: string): Promise<Record<string, string>> {
  const user = getAuth().currentUser
  if (!user) {
    throw new Error('missing_auth_user')
  }
  assertExpectedUid(user.uid, expectedUid)

  const idToken = await user.getIdToken()
  if (!idToken) {
    throw new Error('missing_id_token')
  }

  // VueFire initializes App Check in a client plugin and keeps the instance.
  const appCheck = useAppCheck()
  if (!appCheck) {
    throw new Error('missing_app_check')
  }
  const appCheckToken = await getToken(appCheck, /* forceRefresh */ false)
  if (!appCheckToken.token) {
    throw new Error('missing_app_check_token')
  }

  // Token fetches are async, so the signed-in account may have changed.
  assertExpectedUid(getAuth().currentUser?.uid, expectedUid)
  if (getAuth().currentUser?.uid !== user.uid) {
    throw new Error('auth_user_mismatch')
  }

  return {
    Authorization: `Bearer ${idToken}`,
    'X-Firebase-AppCheck': appCheckToken.token,
  }
}

function assertExpectedUid(actualUid: string | undefined, expectedUid: string | undefined): void {
  if (expectedUid && actualUid !== expectedUid) {
    throw new Error('auth_user_mismatch')
  }
}

/**
 * Call the Cloud Run API with Firebase auth headers.
 *
 * @param path - Path beginning with `/api/`
 * @param init - Fetch options. `baseUrl` overrides runtime config.
 * @returns Fetch response
 * @throws If the caller is offline, tokens cannot be issued, or the network request fails
 */
export async function apiFetch(path: string, init: ApiRequestInit = {}): Promise<Response> {
  const { baseUrl, expectedUid, headers, ...rest } = init
  const origin = resolveApiBaseUrl(baseUrl ?? getApiBaseUrl())
  const authHeaders = await getApiAuthHeaders(expectedUid)
  const merged = new Headers(headers)
  for (const [key, value] of Object.entries(authHeaders)) {
    merged.set(key, value)
  }

  return fetch(`${origin}${path.startsWith('/') ? path : `/${path}`}`, {
    ...rest,
    headers: merged,
  })
}
