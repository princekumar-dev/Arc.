import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const backendDir = path.join(rootDir, 'backend')
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

const colors = {
  reset: '\x1b[0m',
  web: '\x1b[36m',
  api: '\x1b[32m',
  dim: '\x1b[2m',
}

function prefixStream(stream, label, color) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.length > 0) {
        process.stdout.write(`${color}[${label}]${colors.reset} ${line}\n`)
      }
    }
  })
  stream.on('end', () => {
    if (buffer.length > 0) {
      process.stdout.write(`${color}[${label}]${colors.reset} ${buffer}\n`)
    }
  })
}

function start(name, cmd, args, cwd, color) {
  const command = process.platform === 'win32' ? `${cmd} ${args.join(' ')}` : cmd
  const child = spawn(command, process.platform === 'win32' ? [] : args, {
    cwd,
    shell: process.platform === 'win32',
    stdio: ['inherit', 'pipe', 'pipe'],
    env: process.env,
  })
  prefixStream(child.stdout, name, color)
  prefixStream(child.stderr, name, color)
  child.on('exit', (code) => {
    if (!shuttingDown && code !== 0 && code !== null) {
      process.stdout.write(`${colors.dim}[${name}] exited with code ${code}${colors.reset}\n`)
    }
  })
  return child
}

let shuttingDown = false
const procs = [
  start('api', npmCmd, ['run', 'dev'], backendDir, colors.api),
  start('web', npmCmd, ['run', 'dev'], rootDir, colors.web),
]

function shutdown() {
  if (shuttingDown) return
  shuttingDown = true
  for (const p of procs) {
    if (!p.killed) {
      p.kill('SIGINT')
    }
  }
  setTimeout(() => process.exit(0), 400)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
