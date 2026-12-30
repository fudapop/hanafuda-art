/**
 * @fileoverview Authenticated leaderboard write routes.
 *
 * `PUT /me` publishes the caller's public ranking row. `DELETE /me` removes it.
 * The uid always comes from the verified Firebase ID token.
 */

import { Hono } from 'hono'
import type { Context } from 'hono'
import { MAX_LEADERBOARD_BODY_BYTES, parseLeaderboardWrite } from '../leaderboard.js'
import { RecordOutOfBoundsError, type LeaderboardStore } from '../leaderboardStore.js'
import type { AppEnv } from '../types.js'

/**
 * Mounts `PUT /me` and `DELETE /me` on a Hono app that already ran auth.
 *
 * @param store - Leaderboard persistence
 * @returns Hono router
 */
export function leaderboardRoutes(store: LeaderboardStore): Hono<AppEnv> {
  const routes = new Hono<AppEnv>()

  routes.put('/me', async (c) => {
    const user = c.get('user')
    if (!user?.uid) {
      return c.json({ error: 'missing_authorization' }, 401)
    }

    const parsedBody = await readLimitedJson(c, MAX_LEADERBOARD_BODY_BYTES)
    if (!parsedBody.ok) {
      return c.json({ error: parsedBody.error }, parsedBody.status)
    }

    const parsed = parseLeaderboardWrite(parsedBody.value)
    if (!parsed.ok) {
      return c.json({ error: parsed.error }, 400)
    }

    try {
      const entry = await store.upsertMe(user.uid, parsed.value)
      return c.json(serializeEntry(entry), 200)
    } catch (error) {
      if (error instanceof RecordOutOfBoundsError) {
        return c.json({ error: 'record_out_of_bounds' }, 409)
      }
      console.error('Leaderboard upsert failed', error)
      return c.json({ error: 'internal_error' }, 500)
    }
  })

  routes.delete('/me', async (c) => {
    const user = c.get('user')
    if (!user?.uid) {
      return c.json({ error: 'missing_authorization' }, 401)
    }

    try {
      await store.deleteMe(user.uid)
      return c.body(null, 204)
    } catch (error) {
      console.error('Leaderboard delete failed', error)
      return c.json({ error: 'internal_error' }, 500)
    }
  })

  return routes
}

type LimitedJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; error: 'payload_too_large' | 'invalid_json'; status: 413 | 400 }

/**
 * Reads a JSON body without buffering more than `maxBytes`.
 *
 * @param c - Hono request context
 * @param maxBytes - Inclusive byte cap
 * @returns Parsed JSON, or a 413/400 failure
 */
async function readLimitedJson(
  c: Context<AppEnv>,
  maxBytes: number,
): Promise<LimitedJsonResult> {
  const declared = c.req.header('content-length')
  if (declared !== undefined) {
    const length = Number(declared)
    if (Number.isFinite(length) && length > maxBytes) {
      return { ok: false, error: 'payload_too_large', status: 413 }
    }
  }

  const stream = c.req.raw.body
  if (!stream) {
    return { ok: false, error: 'invalid_json', status: 400 }
  }

  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return { ok: false, error: 'payload_too_large', status: 413 }
    }
    chunks.push(value)
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) as unknown }
  } catch {
    return { ok: false, error: 'invalid_json', status: 400 }
  }
}

function serializeEntry(entry: {
  uid: string
  username: string
  avatar: string
  isGuest: boolean
  record: { win: number; loss: number; draw: number; coins: number }
  totalGames: number
  winRate: number
  hasGames: boolean
  meetsMinGames: boolean
  lastUpdated: Date
}) {
  return {
    uid: entry.uid,
    username: entry.username,
    avatar: entry.avatar,
    isGuest: entry.isGuest,
    record: entry.record,
    totalGames: entry.totalGames,
    winRate: entry.winRate,
    hasGames: entry.hasGames,
    meetsMinGames: entry.meetsMinGames,
    lastUpdated: entry.lastUpdated.toISOString(),
  }
}
