import { mountSuspended } from '@nuxt/test-utils/runtime'
import { setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ResultsModal from '../ResultsModal.vue'
import { useOptionsPanel } from '~/composables/useOptionsPanel'
import { useGameDataStore } from '~~/stores/gameDataStore'

const NEXT = '<button type="button" data-results-next>Next</button>'

const mounted: VueWrapper[] = []

function appRoot() {
  return document.getElementById('__nuxt')
}

/** Headless UI marks the app root inert and aria-hidden while a dialog is open. */
function appIsInert() {
  const root = appRoot()
  if (!root) return false
  return root.inert || root.getAttribute('aria-hidden') === 'true'
}

function panel() {
  return document.querySelector('[data-results-panel]')
}

function nextButton() {
  return document.querySelector('[data-results-next]')
}

function showTableButton() {
  return document.querySelector('[data-results-toggle]')
}

function openDialog() {
  return (
    [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find((dialog) => {
      const state = dialog.getAttribute('data-headlessui-state') ?? ''
      return state.split(/\s+/).includes('open')
    }) ?? null
  )
}

async function settle() {
  for (let i = 0; i < 8; i++) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function mountResults(show = true) {
  // Attach inside #__nuxt, as the page does. Headless UI only marks that
  // root inert when the dialog's sentinel lives under a direct child of body.
  const attachTo = document.getElementById('__nuxt')
  if (!attachTo) throw new Error('Missing #__nuxt')
  const wrapper = await mountSuspended(ResultsModal, {
    props: { show },
    slots: { default: NEXT },
    attachTo,
  })
  mounted.push(wrapper)
  await settle()
  return wrapper
}

async function peekAtTable() {
  const toggle = showTableButton()
  expect(toggle, 'Show Table toggle').toBeTruthy()
  toggle!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
}

describe('ResultsModal Show Table', () => {
  beforeEach(() => {
    const pinia = useNuxtApp().vueApp.config.globalProperties.$pinia
    if (pinia) setActivePinia(pinia)
    useGameDataStore().reset()
    useOptionsPanel().closeOptions()
  })

  afterEach(() => {
    for (const wrapper of mounted) wrapper.unmount()
    mounted.length = 0
    useGameDataStore().reset()
    useOptionsPanel().closeOptions()
    document.getElementById('headlessui-portal-root')?.remove()
  })

  it('renders the panel again when the results are shown after Show Table', async () => {
    const wrapper = await mountResults(true)
    expect(panel()).toBeTruthy()

    await peekAtTable()
    expect(panel()).toBeNull()

    await wrapper.setProps({ show: false })
    await settle()
    await wrapper.setProps({ show: true })
    await settle()

    expect(panel()).toBeTruthy()
    expect(nextButton()).toBeTruthy()
    expect(openDialog()).toBeTruthy()
  })

  it('brings the panel and Next back when the round ends, and a peek does not leave the app inert', async () => {
    await mountResults(true)
    expect(appRoot(), 'nuxt root').toBeTruthy()
    expect(appIsInert()).toBe(true)

    await peekAtTable()
    expect(panel()).toBeNull()
    expect(openDialog()).toBeNull()
    expect(appIsInert()).toBe(false)
    expect(document.documentElement.style.overflow).not.toBe('hidden')
    expect(showTableButton(), 'Show Table stays reachable while the table is showing').toBeTruthy()

    useGameDataStore().roundOver = true
    await settle()

    expect(panel()).toBeTruthy()
    expect(nextButton()?.textContent).toContain('Next')
    // Results are a dialog again, so the board is inert. Next is portaled
    // outside #__nuxt and must not sit inside an inert ancestor.
    expect(nextButton()?.closest('#__nuxt')).toBeNull()
    expect(nextButton()?.closest('[inert]')).toBeNull()
    expect(appIsInert() && panel() === null).toBe(false)
    // The peek control steps aside once the results, including Next, are back.
    expect(showTableButton()).toBeNull()
  })

  it('brings the panel back when Show Table is tapped again', async () => {
    await mountResults(true)
    await peekAtTable()
    expect(panel()).toBeNull()
    expect(appIsInert()).toBe(false)

    await peekAtTable()

    expect(panel()).toBeTruthy()
    expect(nextButton()).toBeTruthy()
    expect(openDialog()).toBeTruthy()
  })

  it('closes the dialog while Show Table is hiding the panel', async () => {
    await mountResults(true)
    expect(openDialog()).toBeTruthy()
    expect(appIsInert()).toBe(true)

    await peekAtTable()

    expect(panel()).toBeNull()
    expect(openDialog()).toBeNull()
    expect(appIsInert()).toBe(false)
    expect(document.documentElement.style.overflow).not.toBe('hidden')
    expect(showTableButton()).toBeTruthy()
  })

  it('brings the panel back when the game ends during a peek', async () => {
    await mountResults(true)
    await peekAtTable()
    expect(panel()).toBeNull()
    expect(appIsInert()).toBe(false)

    useGameDataStore().gameOver = true
    await settle()

    expect(panel()).toBeTruthy()
    expect(nextButton()).toBeTruthy()
    expect(openDialog()).toBeTruthy()
  })
})
