import { describe, expect, it } from 'vitest'
import {
  LEADERBOARD_MIN_GAMES,
  MAX_COIN_DECREASE_PER_SYNC,
  MAX_COIN_INCREASE_PER_SYNC,
  MAX_GAMES_PER_SYNC,
  deriveLeaderboardStats,
  isAllowedRecordProgression,
  parseLeaderboardWrite,
  progressionBaseline,
  publicRecordFromProfile,
  rankingCoins,
} from '../leaderboard.js'

const validBody = {
  username: 'Ada',
  avatar: '/avatars/flat-crane.webp',
  isGuest: false,
  record: { win: 2, loss: 1, draw: 0, coins: 600 },
}

describe('parseLeaderboardWrite', () => {
  it('accepts a trimmed username, avatar, optional isGuest, and integer record', () => {
    const parsed = parseLeaderboardWrite({
      username: '  Ada  ',
      avatar: '  /avatars/flat-crane.webp  ',
      record: { win: 2, loss: 1, draw: 0, coins: 600 },
    })

    expect(parsed).toEqual({
      ok: true,
      value: {
        username: 'Ada',
        avatar: '/avatars/flat-crane.webp',
        isGuest: false,
        record: { win: 2, loss: 1, draw: 0, coins: 600 },
      },
    })
  })

  it('rejects empty names, oversized strings, and non-integer records', () => {
    expect(parseLeaderboardWrite({ ...validBody, username: '   ' }).ok).toBe(false)
    expect(parseLeaderboardWrite({ ...validBody, username: 'a'.repeat(201) }).ok).toBe(false)
    expect(parseLeaderboardWrite({ ...validBody, avatar: '' }).ok).toBe(false)
    expect(parseLeaderboardWrite({ ...validBody, avatar: 'a'.repeat(2049) }).ok).toBe(false)
    expect(parseLeaderboardWrite({ ...validBody, isGuest: 'yes' }).ok).toBe(false)
    expect(
      parseLeaderboardWrite({ ...validBody, record: { win: 1.5, loss: 0, draw: 0, coins: 0 } }).ok,
    ).toBe(false)
    expect(
      parseLeaderboardWrite({ ...validBody, record: { win: -1, loss: 0, draw: 0, coins: 0 } }).ok,
    ).toBe(false)
    expect(
      parseLeaderboardWrite({
        ...validBody,
        record: { win: 1, loss: 0, draw: 0, coins: Number.POSITIVE_INFINITY },
      }).ok,
    ).toBe(false)
  })

  it('rejects extra keys so clients cannot smuggle derived fields as authority', () => {
    expect(parseLeaderboardWrite({ ...validBody, uid: 'other' }).ok).toBe(false)
    expect(parseLeaderboardWrite({ ...validBody, totalGames: 999 }).ok).toBe(false)
    expect(
      parseLeaderboardWrite({
        ...validBody,
        record: { win: 1, loss: 0, draw: 0, coins: 0, bonus: 10 },
      }).ok,
    ).toBe(false)
  })
})

describe('deriveLeaderboardStats', () => {
  it('matches the frontend ranking formulas', () => {
    expect(deriveLeaderboardStats({ win: 30, loss: 15, draw: 5, coins: 700 })).toEqual({
      totalGames: 50,
      winRate: 60,
      hasGames: true,
      meetsMinGames: true,
    })
    expect(deriveLeaderboardStats({ win: 0, loss: 0, draw: 0, coins: 500 })).toEqual({
      totalGames: 0,
      winRate: 0,
      hasGames: false,
      meetsMinGames: false,
    })
    expect(
      deriveLeaderboardStats({ win: LEADERBOARD_MIN_GAMES - 1, loss: 0, draw: 0, coins: 0 })
        .meetsMinGames,
    ).toBe(false)
  })
})

describe('rankingCoins and profile snapshots', () => {
  it('adds 500 coins for each unlocked design past the third', () => {
    expect(rankingCoins(200, 3)).toBe(200)
    expect(rankingCoins(200, 4)).toBe(700)
    expect(
      publicRecordFromProfile({
        record: { win: 30, loss: 15, draw: 5, coins: 200 },
        designs: { unlocked: ['a', 'b', 'c', 'd'] },
      }),
    ).toEqual({ win: 30, loss: 15, draw: 5, coins: 700 })
  })
})

describe('isAllowedRecordProgression', () => {
  const baseline = { win: 10, loss: 8, draw: 2, coins: 1000 }

  it('allows a modest offline batch and a coin spend', () => {
    expect(
      isAllowedRecordProgression({ win: 12, loss: 9, draw: 2, coins: 1300 }, baseline, null),
    ).toBe(true)
    expect(
      isAllowedRecordProgression({ win: 10, loss: 8, draw: 2, coins: 500 }, baseline, null),
    ).toBe(true)
  })

  it('rejects negative game deltas, huge jumps, and oversized coin swings', () => {
    expect(
      isAllowedRecordProgression({ win: 9, loss: 8, draw: 2, coins: 1000 }, baseline, null),
    ).toBe(false)
    expect(
      isAllowedRecordProgression(
        { win: 10 + MAX_GAMES_PER_SYNC + 1, loss: 8, draw: 2, coins: 1000 },
        baseline,
        null,
      ),
    ).toBe(false)
    expect(
      isAllowedRecordProgression(
        { win: 10, loss: 8, draw: 2, coins: 1000 + MAX_COIN_INCREASE_PER_SYNC + 1 },
        baseline,
        null,
      ),
    ).toBe(false)
    expect(
      isAllowedRecordProgression(
        { win: 10, loss: 8, draw: 2, coins: 1000 - MAX_COIN_DECREASE_PER_SYNC - 1 },
        baseline,
        null,
      ),
    ).toBe(false)
  })

  it('allows a jump that matches the private profile record', () => {
    const profile = { win: 400, loss: 200, draw: 20, coins: 50_000 }
    expect(isAllowedRecordProgression(profile, baseline, profile)).toBe(true)
    expect(
      isAllowedRecordProgression({ win: 9, loss: 8, draw: 2, coins: 1000 }, baseline, profile),
    ).toBe(false)
  })

  it('uses the public row, then retained bounds, then the profile, then zeros', () => {
    const profile = { win: 3, loss: 1, draw: 0, coins: 800 }
    const retained = { win: 1, loss: 100, draw: 0, coins: 500 }
    expect(progressionBaseline(baseline, retained, profile)).toEqual(baseline)
    expect(progressionBaseline(null, retained, profile)).toEqual(retained)
    expect(progressionBaseline(null, null, profile)).toEqual(profile)
    expect(progressionBaseline(null, null, null)).toEqual({ win: 0, loss: 0, draw: 0, coins: 0 })
  })
})
