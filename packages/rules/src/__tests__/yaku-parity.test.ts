import { describe, expect, it } from 'vitest'
import type { CardName } from '../../../frontend/app/utils/cards'
import {
  checkAll as currentCheckAll,
  checkForWin as currentCheckForWin,
  getCompleted as currentGetCompleted,
  updateTsukiFuda as currentUpdateTsukiFuda,
  YAKU as currentYaku,
} from '../../scripts/current-yaku'
import {
  checkAll,
  checkForWin,
  getCompleted,
  updateTsukiFuda,
  YAKU,
} from '../yaku'

const kasu: CardName[] = [
  'matsu-no-kasu-1',
  'matsu-no-kasu-2',
  'ume-no-kasu-1',
  'ume-no-kasu-2',
  'sakura-no-kasu-1',
  'sakura-no-kasu-2',
  'ayame-no-kasu-1',
  'ayame-no-kasu-2',
  'hagi-no-kasu-1',
  'hagi-no-kasu-2',
]

describe('yaku parity with current hanafuda-art utils', () => {
  it('matches kasu, extra plains, and bright upgrades', () => {
    const gokou = new Set(currentYaku.gokou.cards)
    expect(YAKU.gokou.check(gokou)).toBe(currentYaku.gokou.check(gokou))

    const ten = new Set(kasu)
    expect(checkAll(ten)).toEqual(currentCheckAll(ten))

    const extra = new Set([...kasu, 'botan-no-kasu-1', 'botan-no-kasu-2'] as CardName[])
    expect(checkAll(extra)).toEqual(currentCheckAll(extra))

    const brights = new Set<CardName>(['matsu-ni-tsuru', 'sakura-ni-maku', 'susuki-ni-tsuki'])
    expect(checkAll(brights)).toEqual(currentCheckAll(brights))
    brights.add('yanagi-ni-ono-no-toufuu')
    expect(checkAll(brights)).toEqual(currentCheckAll(brights))
    brights.add('kiri-ni-ho-oh')
    expect(checkAll(brights)).toEqual(currentCheckAll(brights))
  })

  it('matches the mixed collection from the existing yaku tests', () => {
    const collection = new Set<CardName>([
      'matsu-no-kasu-1',
      'matsu-no-kasu-2',
      'ume-no-kasu-1',
      'ume-no-kasu-2',
      'sakura-no-kasu-1',
      'sakura-no-kasu-2',
      'ayame-no-kasu-1',
      'ayame-no-kasu-2',
      'hagi-no-kasu-1',
      'hagi-no-kasu-2',
      'botan-no-kasu-1',
      'matsu-ni-tsuru',
      'sakura-ni-maku',
      'susuki-ni-tsuki',
      'hagi-ni-inoshishi',
      'momiji-ni-shika',
      'botan-ni-chou',
      'botan-no-tan',
      'kiku-no-tan',
      'momiji-no-tan',
    ])
    expect(checkAll(collection)).toEqual(currentCheckAll(collection))
    expect(getCompleted(collection, ['kasu', 'sankou'])).toEqual(
      currentGetCompleted(collection, ['kasu', 'sankou']),
    )
  })

  it('matches viewing, sake wild, tsuki-fuda, and teyaku', () => {
    const viewing = new Set<CardName>(['sakura-ni-maku', 'kiku-ni-sakazuki', 'susuki-ni-tsuki'])
    expect(checkAll(viewing)).toEqual(currentCheckAll(viewing))
    expect(checkAll(viewing, true)).toEqual(currentCheckAll(viewing, true))

    currentYaku.kasu.cards.push('kiku-ni-sakazuki')
    YAKU.kasu.cards.push('kiku-ni-sakazuki')
    const wild = new Set<CardName>([...kasu.slice(0, 9), 'kiku-ni-sakazuki'])
    expect(checkAll(wild)).toEqual(currentCheckAll(wild))
    currentYaku.kasu.cards.pop()
    YAKU.kasu.cards.pop()

    currentUpdateTsukiFuda(2)
    updateTsukiFuda(2)
    const february = new Set<CardName>([
      'ume-ni-uguisu',
      'ume-no-tan',
      'ume-no-kasu-1',
      'ume-no-kasu-2',
    ])
    expect(checkAll(february)).toEqual(currentCheckAll(february))
    currentUpdateTsukiFuda(0)
    updateTsukiFuda(0)

    const teshi = new Set<CardName>([
      'matsu-ni-tsuru',
      'matsu-no-tan',
      'matsu-no-kasu-1',
      'matsu-no-kasu-2',
      'ume-ni-uguisu',
      'ume-no-tan',
      'ume-no-kasu-1',
      'ayame-no-kasu-2',
    ])
    expect(checkForWin(teshi)).toEqual(currentCheckForWin(teshi))

    const kuttsuki = new Set<CardName>([
      'matsu-no-kasu-1',
      'matsu-no-kasu-2',
      'ume-no-kasu-1',
      'ume-no-kasu-2',
      'botan-ni-chou',
      'sakura-no-kasu-1',
      'ayame-no-kasu-1',
      'hagi-ni-inoshishi',
    ])
    expect(checkForWin(kuttsuki)).toEqual(currentCheckForWin(kuttsuki))
  })
})
