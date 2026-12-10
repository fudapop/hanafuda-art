import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import GameBoard from '../GameBoard.vue'
import { useCardHandler } from '~/composables/useCardHandler'
import type { CardName } from '~/utils/cards'
import { useCardStore } from '~~/stores/cardStore'
import { useGameDataStore } from '~~/stores/gameDataStore'
import { usePlayerStore } from '~~/stores/playerStore'

/** Scoped CSS is not injected in this environment, so the delay is checked on the SFC. */
function shownHintRule() {
  const source = readFileSync(
    resolve(process.cwd(), 'app/components/play-area/HandDisplay.vue'),
    'utf8',
  )
  return source.match(/\.turn-hint\.is-shown\s*\{[^}]*\}/)?.[0] ?? ''
}

function expectHandClosed(wrapper: VueWrapper) {
  const region = wrapper.get('[data-board-player-hand]')
  expect(region.classes()).toContain('opacity-80')
  expect(region.attributes('aria-disabled')).toBe('true')
  const listbox = wrapper.get('[role="listbox"]')
  expect(listbox.attributes('aria-disabled')).toBe('true')
  const option = wrapper.find('[role="option"]')
  expect(option.exists()).toBe(true)
  expect(option.attributes('aria-disabled')).toBe('true')
}

function expectHandOpen(wrapper: VueWrapper) {
  const region = wrapper.get('[data-board-player-hand]')
  expect(region.classes()).not.toContain('opacity-80')
  expect(region.attributes('aria-disabled')).toBeUndefined()
  const listbox = wrapper.get('[role="listbox"]')
  expect(listbox.attributes('aria-disabled')).toBeUndefined()
  const option = wrapper.find('[role="option"]')
  expect(option.exists()).toBe(true)
  expect(option.attributes('aria-disabled')).toBeUndefined()
}

describe('local hand shows when a tap will be ignored', () => {
  const mounted: VueWrapper[] = []

  beforeEach(() => {
    const pinia = useNuxtApp().vueApp.config.globalProperties.$pinia
    if (pinia) setActivePinia(pinia)
    useState<CardName | null>('selected', () => null).value = null
    useState('opponent-replay-active', () => false).value = false
    useState('opponent', () => false).value = false
    useState<'p1' | 'p2'>('local-player-key', () => 'p1').value = 'p1'
    useState<string | null>('decision', () => null).value = null
    useGameDataStore().reset()
    useCardStore().reset()
    usePlayerStore().reset('p1')
  })

  afterEach(() => {
    for (const wrapper of mounted) wrapper.unmount()
    mounted.length = 0
  })

  async function mountBoard() {
    const wrapper = await mountSuspended(GameBoard, {
      global: {
        stubs: {
          Deck: true,
          CollectionArea: true,
          OpponentArea: true,
        },
      },
    })
    mounted.push(wrapper)
    await nextTick()
    return wrapper
  }

  it('dims the hand and sets aria-disabled outside the local select phase', async () => {
    const ds = useGameDataStore()
    ds.startRound()
    const wrapper = await mountBoard()

    expectHandOpen(wrapper)
    const yours = wrapper.get('[data-turn-cue="yours"]')
    expect(yours.classes()).toContain('is-shown')
    expect(wrapper.get('[data-turn-cue="opponent"]').classes()).not.toContain('is-shown')

    const shown = shownHintRule()
    expect(shown).toMatch(/opacity:\s*1/)
    expect(shown).not.toMatch(/2000ms|\b2s\b/)

    ds.nextPhase()
    await nextTick()
    expect(ds.checkCurrentPhase('draw')).toBe(true)
    expectHandClosed(wrapper)
    expect(wrapper.get('[data-turn-cue="yours"]').classes()).not.toContain('is-shown')

    const selected = useCardHandler().useSelectedCard()
    await wrapper.get('[role="option"]').trigger('click')
    expect(selected.value).toBeNull()

    ds.nextPhase()
    await nextTick()
    expect(ds.checkCurrentPhase('collect')).toBe(true)
    expectHandClosed(wrapper)

    ds.nextPhase()
    await nextTick()
    expect(ds.checkCurrentPhase('select')).toBe(true)
    expect(ds.getCurrent.player).toBe('p2')
    expectHandClosed(wrapper)
    const opponent = wrapper.get('[data-turn-cue="opponent"]')
    expect(opponent.classes()).toContain('is-shown')
    expect(opponent.text()).toContain('Waiting for opponent')
  })
})
