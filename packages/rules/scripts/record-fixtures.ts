/**
 * Search seeds and write Phase 0 fixtures covering the required scenarios.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { playCurrentRulesGame, type Fixture, type GameOptions } from './current-rules-runner.ts'

const here = dirname(fileURLToPath(import.meta.url))
const fixturesDir = join(here, '../fixtures')

type Need = {
  id: string
  covers: string[]
  options: Partial<GameOptions>
  match: (game: ReturnType<typeof playCurrentRulesGame>) => boolean
}

function hasMove(game: ReturnType<typeof playCurrentRulesGame>, type: string, pred?: (m: Fixture['moves'][number]) => boolean) {
  return game.moves.some((move) => move.type === type && (!pred || pred(move)))
}

function hasYaku(game: ReturnType<typeof playCurrentRulesGame>, name: string) {
  return game.rounds.some((round) => round.completedYaku?.some((yaku) => yaku.name === name))
}

const needs: Need[] = [
  {
    id: 'normal-win',
    covers: ['normal-win'],
    options: {},
    match: (game) => game.rounds.some((round) => round.winner && round.reason === 'stop'),
  },
  {
    id: 'koi-koi-call',
    covers: ['koi-koi'],
    options: {},
    match: (game) => hasMove(game, 'koi-koi-decision', (move) => move.choice === 'koi-koi'),
  },
  {
    id: 'double-over-seven',
    covers: ['double-over-seven'],
    options: { double: true },
    match: (game) =>
      game.rounds.some((round) => {
        if (!round.winner || !round.completedYaku) return false
        const base = round.completedYaku.reduce((sum, yaku) => sum + yaku.points, 0)
        return base >= 7 && round.score >= base * 2
      }),
  },
  {
    id: 'sake-cup-wild',
    covers: ['sake-cup'],
    options: { wild: true },
    match: (game) =>
      game.rounds.some((round) =>
        round.completedYaku?.some(
          (yaku) => yaku.name === 'kasu' && yaku.cards.includes('kiku-ni-sakazuki'),
        ),
      ),
  },
  {
    id: 'teyaku-hand',
    covers: ['teyaku-hand'],
    options: {},
    match: (game) => hasYaku(game, 'teshi') || hasYaku(game, 'kuttsuki'),
  },
  {
    id: 'teyaku-field-redeal',
    covers: ['teyaku-field'],
    options: {},
    match: (game) => hasMove(game, 'redeal'),
  },
  {
    id: 'tsuki-fuda',
    covers: ['tsuki-fuda'],
    options: { rounds: 12 },
    match: (game) => hasYaku(game, 'tsuki-fuda'),
  },
  {
    id: 'hand-exhaustion-draw',
    covers: ['exhaustion'],
    options: {},
    match: (game) => game.rounds.some((round) => round.reason === 'exhausted' && round.winner === null),
  },
  {
    id: 'koi-koi-then-exhaustion-draw',
    covers: ['koi-koi', 'exhaustion', 'koi-koi-exhaustion-draw'],
    options: {},
    match: (game) => {
      let sawKoikoi = false
      for (const move of game.moves) {
        if (move.type === 'koi-koi-decision' && move.choice === 'koi-koi') sawKoikoi = true
        if (move.type === 'round-end') {
          if (sawKoikoi && move.reason === 'exhausted' && move.winner === null) return true
          sawKoikoi = false
        }
      }
      return false
    },
  },
  {
    id: 'viewings-none',
    covers: ['viewings-none'],
    options: { viewings: 'none' },
    match: (game) => game.rounds.some((round) => round.winner),
  },
  {
    id: 'viewings-limited',
    covers: ['viewings-limited'],
    options: { viewings: 'limited' },
    match: (game) => game.rounds.length > 0,
  },
]

function coversOf(game: ReturnType<typeof playCurrentRulesGame>): string[] {
  const covers: string[] = []
  if (game.rounds.some((round) => round.winner && round.reason === 'stop')) covers.push('normal-win')
  if (hasMove(game, 'koi-koi-decision', (move) => move.choice === 'koi-koi')) covers.push('koi-koi')
  if (hasMove(game, 'redeal')) covers.push('teyaku-field')
  if (hasYaku(game, 'teshi') || hasYaku(game, 'kuttsuki')) covers.push('teyaku-hand')
  if (hasYaku(game, 'tsuki-fuda')) covers.push('tsuki-fuda')
  if (game.rounds.some((round) => round.reason === 'exhausted')) covers.push('exhaustion')
  return covers
}

mkdirSync(fixturesDir, { recursive: true })

const written: Fixture[] = []
const maxSeed = 200_000

for (const need of needs) {
  let found: Fixture | null = null
  const limit = need.id.startsWith('teyaku') || need.id === 'tsuki-fuda' ? maxSeed : 20_000
  for (let seed = 1; seed <= limit; seed++) {
    const game = playCurrentRulesGame(seed, need.options)
    if (!need.match(game)) continue
    found = {
      id: need.id,
      covers: [...new Set([...need.covers, ...coversOf(game)])],
      ...game,
    }
    break
  }
  if (!found) {
    console.error(`No seed found for ${need.id} within ${limit} seeds`)
    process.exitCode = 1
    continue
  }
  const path = join(fixturesDir, `${need.id}.json`)
  writeFileSync(path, `${JSON.stringify(found, null, 2)}\n`)
  written.push(found)
  console.log(`wrote ${need.id} seed=${found.seed} rounds=${found.rounds.length} moves=${found.moves.length}`)
}

writeFileSync(
  join(fixturesDir, 'index.json'),
  `${JSON.stringify(
    {
      generatedFrom: 'current hanafuda-art rules (calendar deck, Fisher-Yates)',
      fixtures: written.map((fixture) => ({
        id: fixture.id,
        seed: fixture.seed,
        covers: fixture.covers,
        options: fixture.options,
        rounds: fixture.rounds.length,
      })),
    },
    null,
    2,
  )}\n`,
)

console.log(`recorded ${written.length} fixtures`)
