/**
 * @fileoverview Publish and delete the signed-in player's public leaderboard row
 * through the Cloud Run API.
 *
 * Rankings reads stay on Firestore. Writes go to `PUT /api/leaderboard/me` and
 * `DELETE /api/leaderboard/me`. The server derives `totalGames`, `winRate`,
 * `hasGames`, and `meetsMinGames`, and takes `uid` from the ID token.
 *
 * @example
 * ```ts
 * const result = await publishMyLeaderboard(entry)
 * if (!result.ok && result.retryable) {
 *   // Keep local stats; retry on the next profile sync.
 * }
 * ```
 */

import { apiFetch, type ApiRequestInit } from './apiClient'
import type { LeaderboardEntry, LeaderboardRecord } from './leaderboard'

export type LeaderboardWritePayload = {
  username: string
  avatar: string
  isGuest: boolean
  record: LeaderboardRecord
}

export type LeaderboardApiSuccess = {
  ok: true
  status: number
}

export type LeaderboardApiFailure = {
  ok: false
  retryable: boolean
  status?: number
  error: string
}

export type LeaderboardApiResult = LeaderboardApiSuccess | LeaderboardApiFailure

const NON_RETRYABLE_STATUSES = new Set([400, 403, 409, 413])

/**
 * Body accepted by `PUT /api/leaderboard/me`. Extra snapshot fields stay off
 * the wire because the server recomputes them.
 *
 * @param entry - Public snapshot built from the local profile
 * @returns Payload with integer record values
 */
export function toLeaderboardWritePayload(entry: LeaderboardEntry): LeaderboardWritePayload {
  return {
    username: entry.username,
    avatar: entry.avatar,
    isGuest: entry.isGuest,
    record: {
      win: integerCount(entry.record.win),
      loss: integerCount(entry.record.loss),
      draw: integerCount(entry.record.draw),
      coins: integerCount(entry.record.coins),
    },
  }
}

/**
 * Publish the caller's public ranking row.
 *
 * @param entry - Snapshot derived from the local profile
 * @param init - Optional fetch overrides, including `baseUrl`
 * @returns Success, a retryable failure, or a rejected payload
 */
export async function publishMyLeaderboard(
  entry: LeaderboardEntry,
  init: ApiRequestInit = {},
): Promise<LeaderboardApiResult> {
  try {
    const response = await apiFetch('/api/leaderboard/me', {
      ...init,
      method: 'PUT',
      expectedUid: entry.uid,
      headers: {
        'Content-Type': 'application/json',
        ...headersToObject(init.headers),
      },
      body: JSON.stringify(toLeaderboardWritePayload(entry)),
    })
    return interpretResponse(response, 200)
  } catch (error) {
    return networkFailure(error)
  }
}

/**
 * Remove the caller's public ranking row. The request is idempotent.
 *
 * @param init - Optional fetch overrides, including `baseUrl`
 * @returns Success, a retryable failure, or a rejected request
 */
export async function deleteMyLeaderboard(
  init: ApiRequestInit = {},
): Promise<LeaderboardApiResult> {
  try {
    const response = await apiFetch('/api/leaderboard/me', {
      ...init,
      method: 'DELETE',
    })
    return interpretResponse(response, 204)
  } catch (error) {
    return networkFailure(error)
  }
}

async function interpretResponse(
  response: Response,
  successStatus: number,
): Promise<LeaderboardApiResult> {
  if (response.status === successStatus) {
    return { ok: true, status: response.status }
  }

  const error = await readErrorCode(response)
  return {
    ok: false,
    retryable: !NON_RETRYABLE_STATUSES.has(response.status),
    status: response.status,
    error,
  }
}

async function readErrorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error) return body.error
  } catch {
    // DELETE and some gateways return an empty body.
  }
  return `http_${response.status}`
}

function networkFailure(error: unknown): LeaderboardApiFailure {
  const message = error instanceof Error ? error.message : 'network_error'
  return { ok: false, retryable: true, error: message }
}

function integerCount(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.trunc(value)
}

function headersToObject(headers: HeadersInit | undefined): Record<string, string> {
  if (!headers) return {}
  if (headers instanceof Headers) {
    return Object.fromEntries(headers.entries())
  }
  if (Array.isArray(headers)) {
    return Object.fromEntries(headers)
  }
  return { ...headers }
}
