// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildLeaderboardEntry } from '../leaderboard'
import {
  deleteMyLeaderboard,
  publishMyLeaderboard,
  toLeaderboardWritePayload,
} from '../leaderboardApi'

vi.mock('../apiClient', () => ({
  apiFetch: vi.fn(),
}))

const entry = buildLeaderboardEntry({
  uid: 'user-1',
  username: 'Ada',
  avatar: '/avatars/flat-crane.webp',
  isGuest: false,
  record: { win: 2, loss: 1, draw: 0, coins: 100 },
  designs: { unlocked: ['a', 'b', 'c', 'd'] },
})!

describe('toLeaderboardWritePayload', () => {
  it('sends only the fields the API accepts and truncates record values', () => {
    expect(
      toLeaderboardWritePayload({
        ...entry,
        record: { win: 2.9, loss: 1, draw: 0, coins: 600.2 },
      }),
    ).toEqual({
      username: 'Ada',
      avatar: '/avatars/flat-crane.webp',
      isGuest: false,
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
    })
  })
})

describe('publishMyLeaderboard', () => {
  beforeEach(async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('PUTs the write payload to /api/leaderboard/me', async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ uid: 'user-1' }), { status: 200 }),
    )

    await expect(publishMyLeaderboard(entry)).resolves.toEqual({ ok: true, status: 200 })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/leaderboard/me',
      expect.objectContaining({
        method: 'PUT',
        expectedUid: 'user-1',
        body: JSON.stringify(toLeaderboardWritePayload(entry)),
      }),
    )
  })

  it('treats a bounds rejection as non-retryable', async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'record_out_of_bounds' }), { status: 409 }),
    )

    await expect(publishMyLeaderboard(entry)).resolves.toEqual({
      ok: false,
      retryable: false,
      status: 409,
      error: 'record_out_of_bounds',
    })
  })

  it('treats rate limits and server errors as retryable', async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }),
    )

    await expect(publishMyLeaderboard(entry)).resolves.toMatchObject({
      ok: false,
      retryable: true,
      status: 429,
    })
  })

  it('treats a network failure as retryable', async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockRejectedValueOnce(new Error('Failed to fetch'))

    await expect(publishMyLeaderboard(entry)).resolves.toEqual({
      ok: false,
      retryable: true,
      error: 'Failed to fetch',
    })
  })
})

describe('deleteMyLeaderboard', () => {
  it('DELETEs /api/leaderboard/me and accepts 204', async () => {
    const { apiFetch } = await import('../apiClient')
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(deleteMyLeaderboard()).resolves.toEqual({ ok: true, status: 204 })
    expect(apiFetch).toHaveBeenCalledWith(
      '/api/leaderboard/me',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })
})
