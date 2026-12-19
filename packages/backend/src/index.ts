/**
 * @fileoverview Cloud Run entrypoint for the Hanafuda API.
 *
 * Listens on `PORT` (default 8080) and shuts down cleanly on SIGTERM/SIGINT.
 */

import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { loadConfig } from './env.js'

const config = loadConfig()
const app = createApp({ config })

const server = serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: config.hostname,
  },
  (info) => {
    console.log(`Server running on http://${config.hostname}:${info.port}`)
  },
)

const SHUTDOWN_TIMEOUT_MS = 10_000
let shuttingDown = false

/**
 * Stops accepting connections and exits after in-flight requests finish.
 *
 * @param signal - Signal that triggered shutdown
 */
function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`Received ${signal}, shutting down`)

  const forceTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout')
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  forceTimer.unref()

  server.close((error) => {
    if (error) {
      console.error('Error during shutdown', error)
      process.exit(1)
    }
    process.exit(0)
  })
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

export default app
