import { applyAction, deal, type GameAction, type GameMove, type GameState } from '../index'

export type FixtureFile = {
  id: string
  seed: number
  options: GameState['options']
  actions: GameAction[]
  moves: GameMove[]
  rounds: GameState['roundHistory']
  scores: GameState['scores']
}

/**
 * Replay a recorded action list through the rules package.
 *
 * @param fixture - Phase 0 fixture
 * @returns Final state and every move emitted
 */
export function replayFixture(fixture: FixtureFile): { state: GameState; moves: GameMove[] } {
  const opening = deal(fixture.seed, fixture.options)
  let state = opening.state
  const moves = opening.moves
  const allMoves = [...moves]

  for (const action of fixture.actions) {
    const result = applyAction(state, action)
    state = result.state
    allMoves.push(...result.moves)
  }

  return { state, moves: allMoves }
}
