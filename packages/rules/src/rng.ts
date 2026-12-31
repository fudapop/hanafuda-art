/**
 * Seeded RNG and an unbiased Fisher-Yates shuffle.
 *
 * The live game still uses `Math.random`. Seeded play uses mulberry32 so a
 * fixture seed reproduces the same deal and CPU koi-koi rolls.
 */

export type Rng = {
  /** Current mulberry32 state, serializable. */
  state: number
  /** Next float in `[0, 1)`. */
  next: () => number
}

/**
 * Create a mulberry32 generator.
 *
 * @param seed - Unsigned 32-bit seed
 * @returns Generator whose `state` can be stored on game state
 */
export function createRng(seed: number): Rng {
  const rng: Rng = {
    state: seed >>> 0,
    next: () => {
      // Match the fixture recorder: add without forcing uint32 until the output.
      const t = rng.state + 0x6d2b79f5
      rng.state = t >>> 0
      let r = Math.imul(t ^ (t >>> 15), 1 | t)
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296
    },
  }
  return rng
}

/**
 * Restore a generator from a saved mulberry32 state.
 *
 * @param state - Value previously read from `rng.state`
 * @returns Generator continuing that sequence
 */
export function rngFromState(state: number): Rng {
  const rng = createRng(0)
  rng.state = state >>> 0
  return rng
}

/**
 * Unbiased Fisher-Yates shuffle.
 *
 * Walks from the end of the deck and swaps each card with a uniformly chosen
 * earlier-or-same index, so every permutation is equally likely.
 *
 * @param deck - Cards to shuffle
 * @param random - Float source in `[0, 1)`
 * @returns New shuffled array
 */
export function shuffleWith<T>(deck: readonly T[], random: () => number): T[] {
  const cards = [...deck]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const current = cards[i]!
    cards[i] = cards[j]!
    cards[j] = current
  }
  return cards
}
