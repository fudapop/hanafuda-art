/**
 * @fileoverview Public leaderboard document shape, validation, and write bounds.
 *
 * Field names and derived values match `packages/frontend/app/utils/leaderboard.ts`
 * and the `match /leaderboard/{userId}` block in `firestore.rules`. Clients may
 * send `username`, `avatar`, optional `isGuest`, and `record`. The server always
 * recomputes `totalGames`, `winRate`, `hasGames`, and `meetsMinGames`.
 */

/** Games required before a player appears on the win-rate board. */
export const LEADERBOARD_MIN_GAMES = 50

/** Matches the Firestore rules string caps. */
export const LEADERBOARD_USERNAME_MAX = 200
export const LEADERBOARD_AVATAR_MAX = 2048

/**
 * Coin adjustment copied from the Rankings page.
 * Each unlocked design past the third adds 500 coins on the public board.
 */
export const RANKING_FREE_DESIGNS = 3
export const RANKING_COINS_PER_EXTRA_DESIGN = 500

/**
 * Per-sync caps for an existing public row.
 *
 * Single-player progress is local-first, so a client can finish many games
 * offline and publish them in one request. These caps still admit that batch:
 * - at most 500 additional finished games
 * - at most 250_000 additional public coins (high Koi-Koi scores plus the
 *   ranking-coin adjustment when extra designs unlock)
 * - at most 250_000 fewer public coins (unlock spends; ranking coins usually
 *   stay flat because the public total adds the spend back)
 *
 * Wins, losses, and draws may not decrease, and coins may not jump past those
 * caps, unless the submitted record matches the private `users/u_{uid}`
 * profile. That exception covers first backfill, a leaderboard row that lagged
 * the profile, and a profile reset.
 */
export const MAX_GAMES_PER_SYNC = 500
export const MAX_COIN_INCREASE_PER_SYNC = 250_000
export const MAX_COIN_DECREASE_PER_SYNC = 250_000

/** Hard ceiling so a payload cannot store non-practical Firestore numbers. */
export const MAX_RECORD_VALUE = 1_000_000_000

/**
 * Maximum PUT body size. A valid payload is username (200) plus avatar (2048)
 * plus a small record object, so 8 KiB leaves room for JSON overhead.
 */
export const MAX_LEADERBOARD_BODY_BYTES = 8_192

export type LeaderboardRecord = {
  win: number
  loss: number
  draw: number
  coins: number
}

export type LeaderboardWriteInput = {
  username: string
  avatar: string
  isGuest: boolean
  record: LeaderboardRecord
}

export type LeaderboardEntry = {
  uid: string
  username: string
  avatar: string
  isGuest: boolean
  record: LeaderboardRecord
  totalGames: number
  winRate: number
  hasGames: boolean
  meetsMinGames: boolean
  lastUpdated: Date
}

export type UserProfileSnapshot = {
  record?: Partial<LeaderboardRecord> | null
  designs?: { unlocked?: readonly unknown[] | null } | null
}

export type ValidationFailure = {
  ok: false
  error: 'invalid_payload'
}

export type ValidationSuccess<T> = {
  ok: true
  value: T
}

const WRITE_KEYS = ['username', 'avatar', 'isGuest', 'record'] as const
const RECORD_KEYS = ['win', 'loss', 'draw', 'coins'] as const

/**
 * Public coin total. Does not change the stored profile record.
 *
 * @param rawCoins - Coins saved on the private profile
 * @param unlockedCount - Number of unlocked deck designs
 * @returns Coins shown on the leaderboard
 */
export function rankingCoins(rawCoins: number, unlockedCount: number): number {
  const spentBack =
    Math.max(unlockedCount - RANKING_FREE_DESIGNS, 0) * RANKING_COINS_PER_EXTRA_DESIGN
  return rawCoins + spentBack
}

/**
 * Derive ranking fields from a validated record. Never reads client-supplied
 * `totalGames`, `winRate`, `hasGames`, or `meetsMinGames`.
 *
 * @param record - Finite non-negative integer wins, losses, draws, and coins
 * @returns Derived public ranking fields
 */
export function deriveLeaderboardStats(record: LeaderboardRecord): {
  totalGames: number
  winRate: number
  hasGames: boolean
  meetsMinGames: boolean
} {
  const totalGames = record.win + record.loss + record.draw
  return {
    totalGames,
    winRate: totalGames > 0 ? (record.win / totalGames) * 100 : 0,
    hasGames: totalGames > 0,
    meetsMinGames: totalGames >= LEADERBOARD_MIN_GAMES,
  }
}

/**
 * Parse and strictly validate a PUT `/api/leaderboard/me` body.
 *
 * @param body - Parsed JSON value
 * @returns Normalized write input, or `invalid_payload`
 */
export function parseLeaderboardWrite(
  body: unknown,
): ValidationSuccess<LeaderboardWriteInput> | ValidationFailure {
  if (!isPlainObject(body)) return invalidPayload()
  if (!hasOnlyKeys(body, WRITE_KEYS)) return invalidPayload()

  if (typeof body.username !== 'string') return invalidPayload()
  const username = body.username.trim()
  if (username.length === 0 || username.length > LEADERBOARD_USERNAME_MAX) {
    return invalidPayload()
  }

  if (typeof body.avatar !== 'string') return invalidPayload()
  const avatar = body.avatar.trim()
  if (avatar.length === 0 || avatar.length > LEADERBOARD_AVATAR_MAX) {
    return invalidPayload()
  }

  let isGuest = false
  if (body.isGuest !== undefined) {
    if (typeof body.isGuest !== 'boolean') return invalidPayload()
    isGuest = body.isGuest
  }

  const record = parseRecord(body.record)
  if (!record) return invalidPayload()

  return { ok: true, value: { username, avatar, isGuest, record } }
}

/**
 * Read a stored leaderboard record, treating missing or invalid numbers as 0.
 *
 * @param value - Firestore `record` map
 * @returns Normalized record
 */
export function readStoredRecord(value: unknown): LeaderboardRecord {
  const record = isPlainObject(value) ? value : {}
  return {
    win: storedCount(record.win),
    loss: storedCount(record.loss),
    draw: storedCount(record.draw),
    coins: storedCount(record.coins),
  }
}

/**
 * Public ranking record derived from a private user profile.
 *
 * @param profile - `users/u_{uid}` document data
 * @returns Public record, or null when the profile has no usable record
 */
export function publicRecordFromProfile(
  profile: UserProfileSnapshot | null,
): LeaderboardRecord | null {
  if (!profile?.record) return null
  const unlockedCount = profile.designs?.unlocked?.length ?? 0
  return {
    win: storedCount(profile.record.win),
    loss: storedCount(profile.record.loss),
    draw: storedCount(profile.record.draw),
    coins: rankingCoins(storedCount(profile.record.coins), unlockedCount),
  }
}

/**
 * Whether a write may replace `baseline` with `next`.
 *
 * @param next - Validated record from the request
 * @param baseline - Current public row, profile snapshot, or zeros
 * @param profileRecord - Public record derived from `users/u_{uid}`, if any
 * @returns True when the change is a bounded sync or a profile match
 */
export function isAllowedRecordProgression(
  next: LeaderboardRecord,
  baseline: LeaderboardRecord,
  profileRecord: LeaderboardRecord | null,
): boolean {
  if (profileRecord && recordsEqual(next, profileRecord)) return true

  if (next.win < baseline.win || next.loss < baseline.loss || next.draw < baseline.draw) {
    return false
  }

  const gamesDelta =
    next.win - baseline.win + (next.loss - baseline.loss) + (next.draw - baseline.draw)
  if (gamesDelta > MAX_GAMES_PER_SYNC) return false

  const coinDelta = next.coins - baseline.coins
  if (coinDelta > MAX_COIN_INCREASE_PER_SYNC) return false
  if (coinDelta < -MAX_COIN_DECREASE_PER_SYNC) return false

  return true
}

/**
 * Choose the baseline a bounded write is measured against.
 *
 * An existing public row wins. If that row was deleted, the last accepted
 * record is kept separately so a delete-and-republish cannot erase losses.
 * Otherwise the private profile is the baseline so a first publish cannot
 * invent a career the profile does not have, unless the submitted record
 * matches that profile. A player with neither document starts from zeros
 * (new accounts begin at 500 coins and 0 games).
 *
 * @param existing - Current `leaderboard/{uid}` record
 * @param retained - Last accepted record kept after `DELETE /me`
 * @param profileRecord - Public record derived from `users/u_{uid}`
 * @returns Baseline record
 */
export function progressionBaseline(
  existing: LeaderboardRecord | null,
  retained: LeaderboardRecord | null,
  profileRecord: LeaderboardRecord | null,
): LeaderboardRecord {
  if (existing) return existing
  if (retained) return retained
  if (profileRecord) return profileRecord
  return { win: 0, loss: 0, draw: 0, coins: 0 }
}

function parseRecord(value: unknown): LeaderboardRecord | null {
  if (!isPlainObject(value) || !hasOnlyKeys(value, RECORD_KEYS)) return null
  const win = parseCount(value.win)
  const loss = parseCount(value.loss)
  const draw = parseCount(value.draw)
  const coins = parseCount(value.coins)
  if (win === null || loss === null || draw === null || coins === null) return null
  return { win, loss, draw, coins }
}

function parseCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || !Number.isFinite(value)) {
    return null
  }
  if (value < 0 || value > MAX_RECORD_VALUE) return null
  return value
}

function storedCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0
  return Math.trunc(value)
}

function recordsEqual(left: LeaderboardRecord, right: LeaderboardRecord): boolean {
  return (
    left.win === right.win &&
    left.loss === right.loss &&
    left.draw === right.draw &&
    left.coins === right.coins
  )
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key))
}

function invalidPayload(): ValidationFailure {
  return { ok: false, error: 'invalid_payload' }
}
