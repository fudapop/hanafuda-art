import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { replayFixture, type FixtureFile } from './replay'

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), '../../fixtures')

const fixtures = readdirSync(fixturesDir)
  .filter((name) => name.endsWith('.json') && name !== 'index.json')
  .map((name) => JSON.parse(readFileSync(join(fixturesDir, name), 'utf8')) as FixtureFile)

describe('fixture parity', () => {
  it('loads every recorded fixture', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(9)
  })

  it.each(fixtures)('replays $id with identical moves, results, and scores', (fixture) => {
    const { state, moves } = replayFixture(fixture)
    expect(moves).toEqual(fixture.moves)
    expect(state.roundHistory).toEqual(fixture.rounds)
    expect(state.scores).toEqual(fixture.scores)
  })
})
