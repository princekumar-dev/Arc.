import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from './config/db.js'
import { startBackgroundRunner, stopBackgroundRunner } from './engine/runner.js'
import authRoutes from './routes/auth.js'
import coreRoutes from './routes/core.js'
import agentRoutes from './routes/agents.js'
import workspaceRoutes from './routes/workspace.js'
import codeRoutes from './routes/code.js'
import arcToolsRoutes from './routes/arcTools.js'

const app = express()
const PORT = Number(process.env.PORT) || 5000

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, cb) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^https:\/\/[a-z0-9-]+\.devtunnels\.ms$/i.test(origin)
      ) {
        return cb(null, true)
      }
      return cb(new Error(`Origin ${origin} not allowed by CORS`))
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '5mb' }))

/* Health check */
app.get('/api/health', (_req, res) => {
  const dbState = mongoose.connection.readyState === 1
  res.json({
    status: dbState ? 'ok' : 'degraded',
    service: 'arc-backend',
    database: mongoose.connection.name || 'arc',
    databaseConnected: dbState,
    llmConfigured: Boolean(process.env.LLM_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  })
})

/* API Routers */
app.use('/api/auth', authRoutes)
app.use('/api', coreRoutes)
app.use('/api', agentRoutes)
app.use('/api', workspaceRoutes)
app.use('/api', codeRoutes)
app.use('/api', arcToolsRoutes)

/* Error handler */
app.use((err, _req, res, _next) => {
  console.error('[api-error]', err)
  res.status(err.status || 500).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected server error occurred.',
    },
  })
})

async function start() {
  try {
    await connectDB()
    startBackgroundRunner()
    const server = app.listen(PORT, () => {
      console.log(`[server] Arc. API running at http://localhost:${PORT}`)
      console.log(`[server] Health check -> http://localhost:${PORT}/api/health`)
    })

    const shutdown = async () => {
      console.log('[server] Shutting down gracefully...')
      stopBackgroundRunner()
      server.close(async () => {
        await disconnectDB()
        process.exit(0)
      })
    }
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
  } catch (err) {
    console.error('[server] Failed to start:', err.message)
    process.exit(1)
  }
}

start()
