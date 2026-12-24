import { describe, expect, it } from 'vitest'
import { DEFAULT_ALLOWED_ORIGINS, loadConfig, parseAllowedOrigins } from '../env.js'

describe('loadConfig', () => {
  it('defaults PORT to 8080 for Cloud Run', () => {
    expect(loadConfig({}).port).toBe(8080)
  })

  it('reads PORT from the environment', () => {
    expect(loadConfig({ PORT: '3000' }).port).toBe(3000)
  })

  it('uses default CORS origins when unset', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([...DEFAULT_ALLOWED_ORIGINS])
  })

  it('parses CORS_ALLOWED_ORIGINS', () => {
    expect(parseAllowedOrigins('https://newhanafuda.art, https://play.fudapop.com')).toEqual([
      'https://newhanafuda.art',
      'https://play.fudapop.com',
    ])
  })
})
