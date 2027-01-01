#!/usr/bin/env node
/**
 * Desktop performance baseline for the current koi-koi table.
 *
 * Plays a short single-player game in headless Chrome with CPU throttling,
 * records frame timing and long tasks during deal / play / capture, then
 * runs Lighthouse in its mobile form factor.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/desktop-table-baseline.mjs
 *
 * Writes JSON to stdout. Later PRs should rerun the same command and compare.
 */

import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000'
const TABLE = process.env.TABLE === 'next' ? 'next' : 'classic'
const GAME_URL = TABLE === 'next' ? `${BASE_URL.replace(/\/$/, '')}/?table=next` : BASE_URL
const CPU_THROTTLE = Number(process.env.CPU_THROTTLE || 4)
const VIEWPORT = { width: 1280, height: 800 }
const OUT =
  process.env.BASELINE_OUT ||
  resolve(
    dirname(fileURLToPath(import.meta.url)),
    TABLE === 'next'
      ? '../../../docs/desktop-table-baseline-next.json'
      : '../../../docs/desktop-table-baseline.json',
  )

function percentile(values, p) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[index]
}

function summarizeFrames(deltas) {
  if (!deltas.length) {
    return { frames: 0, avgMs: 0, p95Ms: 0, maxMs: 0, droppedOver32: 0 }
  }
  const sum = deltas.reduce((total, value) => total + value, 0)
  return {
    frames: deltas.length,
    avgMs: Number((sum / deltas.length).toFixed(2)),
    p95Ms: Number(percentile(deltas, 95).toFixed(2)),
    maxMs: Number(Math.max(...deltas).toFixed(2)),
    droppedOver32: deltas.filter((delta) => delta > 32).length,
  }
}

async function installPerfHooks(page) {
  await page.addInitScript(() => {
    window.__baseline = {
      frames: [],
      longTasks: [],
      marks: {},
    }
    let last = performance.now()
    const tick = (now) => {
      window.__baseline.frames.push(now - last)
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__baseline.longTasks.push({
            start: entry.startTime,
            duration: entry.duration,
            name: entry.name,
          })
        }
      })
      observer.observe({ type: 'longtask', buffered: true })
    } catch {
      // Long-task observer is missing in some Chromium builds.
    }
  })
}

async function snapshotWindow(page, label, startedAt) {
  return page.evaluate(
    ({ label, startedAt }) => {
      const now = performance.now()
      const frames = window.__baseline.frames.splice(0)
      const longTasks = window.__baseline.longTasks.filter(
        (task) => task.start >= startedAt && task.start <= now,
      )
      window.__baseline.marks[label] = { startedAt, endedAt: now }
      return { frames, longTasks, durationMs: now - startedAt }
    },
    { label, startedAt },
  )
}

async function clickPlayNow(page) {
  const play = page.getByRole('button', { name: /play now/i })
  await play.waitFor({ timeout: 30000 })
  await play.click()
}

async function waitForDeal(page) {
  if (TABLE === 'next') {
    await page.locator('[data-next-table]').waitFor({ timeout: 30000 })
    await page.locator('[data-next-table][data-animating="false"]').waitFor({ timeout: 30000 })
    await page.locator('[data-next-table] [data-zone="hand-self"]').first().waitFor({ timeout: 30000 })
    return
  }
  await page.locator('[data-board-player-hand] [role="option"]').first().waitFor({ timeout: 30000 })
}

async function waitForNextIdle(page) {
  await page.locator('[data-next-table][data-animating="false"]').waitFor({ timeout: 30000 })
}

async function resolveNextDrawChoice(page) {
  const match = page.locator('[data-next-table] [data-zone="field"]:not([disabled])')
  if ((await match.count()) >= 2) {
    await match.first().click()
    await waitForNextIdle(page)
  }
}

async function waitForNextSelect(page) {
  const deadline = Date.now() + 30000
  while (Date.now() < deadline) {
    await resolveNextDrawChoice(page)
    const stop = page.getByRole('button', { name: /^stop$/i })
    if (await stop.count()) {
      await stop.first().click()
      await page.waitForTimeout(500)
    }
    const hand = page.locator('[data-next-table] [data-zone="hand-self"]:not([disabled])')
    if (await hand.count()) return
    const roundOver = page.getByText(/called stop|round is a draw|winner/i)
    if (await roundOver.count()) return
    await page.waitForTimeout(200)
  }
  throw new Error('Next table did not return to a local select phase')
}

async function playOneTurn(page) {
  if (TABLE === 'next') {
    await waitForNextSelect(page)
    const handCards = page.locator('[data-next-table] [data-zone="hand-self"]:not([disabled])')
    const count = await handCards.count()
    if (!count) throw new Error('Next table capture sample has no playable hand card')
    for (let i = 0; i < count; i++) {
      await handCards.nth(i).click()
      await page.waitForTimeout(200)
      const discard = page.locator('[data-next-table] [data-discard]')
      if (await discard.count()) {
        await discard.click()
        break
      }
      const match = page.locator('[data-next-table] [data-zone="field"]:not([disabled])')
      if (await match.count()) {
        await match.first().click()
        break
      }
    }
    await waitForNextIdle(page)
    await resolveNextDrawChoice(page)
    await page.waitForTimeout(3500)
    await waitForNextSelect(page)
    return
  }

  const handCards = page.locator('[data-board-player-hand] [role="option"]')
  const count = await handCards.count()
  for (let i = 0; i < count; i++) {
    await handCards.nth(i).click()
    await page.waitForTimeout(200)
    const discardButtons = page.locator('[data-board-field] button')
    let discarded = false
    for (let j = 0; j < (await discardButtons.count()); j++) {
      if (await discardButtons.nth(j).isVisible()) {
        await discardButtons.nth(j).click()
        discarded = true
        break
      }
    }
    if (discarded) break
    const highlighted = page.locator('[data-board-field] .card.after\\:animate-pulse')
    if (await highlighted.count()) {
      await highlighted.first().click()
      break
    }
  }
  await page.waitForTimeout(3500)
}

async function runGame(page) {
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE })

  await page.goto(GAME_URL, { waitUntil: 'networkidle', timeout: 60000 })
  await clickPlayNow(page)

  const dealStart = await page.evaluate(() => performance.now())
  await waitForDeal(page)
  await page.waitForTimeout(800)
  const deal = await snapshotWindow(page, 'deal', dealStart)

  const playStart = await page.evaluate(() => performance.now())
  await playOneTurn(page)
  const play = await snapshotWindow(page, 'play', playStart)

  const captureStart = await page.evaluate(() => performance.now())
  await playOneTurn(page)
  await page.waitForTimeout(1500)
  const capture = await snapshotWindow(page, 'capture', captureStart)

  const summarize = (sample) => ({
    durationMs: Number(sample.durationMs.toFixed(1)),
    frames: summarizeFrames(sample.frames.slice(1)),
    longTasks: {
      count: sample.longTasks.length,
      totalMs: Number(sample.longTasks.reduce((total, task) => total + task.duration, 0).toFixed(1)),
      maxMs: Number(
        (sample.longTasks.reduce((max, task) => Math.max(max, task.duration), 0) || 0).toFixed(1),
      ),
    },
  })

  return {
    deal: summarize(deal),
    play: summarize(play),
    capture: summarize(capture),
  }
}

function runLighthouse(url) {
  return new Promise((resolvePromise, reject) => {
    const out = resolve('/tmp/hanafuda-desktop-baseline-lighthouse.json')
    const child = spawn(
      'pnpm',
      [
        'dlx',
        'lighthouse',
        url,
        '--quiet',
        '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
        '--only-categories=performance',
        '--form-factor=mobile',
        '--screenEmulation.mobile=true',
        '--output=json',
        `--output-path=${out}`,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('exit', async (code) => {
      if (code !== 0) {
        reject(new Error(`Lighthouse exited ${code}: ${stderr}`))
        return
      }
      const { readFile } = await import('node:fs/promises')
      const report = JSON.parse(await readFile(out, 'utf8'))
      const audits = report.audits || {}
      resolvePromise({
        performanceScore: report.categories?.performance?.score ?? null,
        firstContentfulPaintMs: audits['first-contentful-paint']?.numericValue ?? null,
        largestContentfulPaintMs: audits['largest-contentful-paint']?.numericValue ?? null,
        totalBlockingTimeMs: audits['total-blocking-time']?.numericValue ?? null,
        cumulativeLayoutShift: audits['cumulative-layout-shift']?.numericValue ?? null,
        speedIndexMs: audits['speed-index']?.numericValue ?? null,
      })
    })
  })
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})

try {
  const page = await browser.newPage({ viewport: VIEWPORT })
  await installPerfHooks(page)
  const gameplay = await runGame(page)
  await browser.close()

  const lighthouse = await runLighthouse(BASE_URL)
  const result = {
    recordedAt: new Date().toISOString(),
    table: TABLE,
    baseUrl: BASE_URL,
    viewport: VIEWPORT,
    cpuThrottle: CPU_THROTTLE,
    chrome: 'headless',
    gameplay,
    lighthouseMobile: lighthouse,
  }

  await mkdir(dirname(OUT), { recursive: true })
  await writeFile(OUT, `${JSON.stringify(result, null, 2)}\n`)
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
} catch (error) {
  await browser.close().catch(() => {})
  throw error
}
