import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const base = process.env.NN_BASE ?? 'http://localhost:5173'
const out = '.impeccable/review'
await mkdir(out, { recursive: true })

const routes = [
  { name: 'landing', url: '/' },
  { name: 'login', url: '/login' },
  { name: 'register', url: '/register' },
  { name: 'dashboard', url: '/app' },
  { name: 'planner', url: '/app/planner' },
  { name: 'agent', url: '/app/agent' },
  { name: 'tutor', url: '/app/tutor' },
  { name: 'documents', url: '/app/documents' },
  { name: 'assessments', url: '/app/assessments' },
  { name: 'analytics', url: '/app/analytics' },
  { name: 'approvals', url: '/app/approvals' },
  { name: 'reports', url: '/app/reports' },
  { name: 'settings', url: '/app/settings' },
]

const viewports = [
  { tag: '', w: 1440, h: 1000 },
  { tag: '-mobile', w: 390, h: 844 },
]

// Mobile shots only for the screens where stacking matters most
const mobileOnly = new Set(['landing', 'dashboard', 'planner', 'tutor'])

const only = process.argv[2]
const browser = await chromium.launch()
let errorCount = 0

for (const r of routes) {
  if (only && !r.name.includes(only)) continue
  for (const v of viewports) {
    if (v.tag && !mobileOnly.has(r.name)) continue
    const page = await browser.newPage({
      viewport: { width: v.w, height: v.h },
      deviceScaleFactor: 1,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`)
    })
    try {
      await page.goto(base + r.url, { waitUntil: 'load', timeout: 20000 })
      await page.waitForTimeout(700)
      await page.screenshot({ path: `${out}/${r.name}${v.tag}.png`, fullPage: true })
      console.log(`captured ${r.name}${v.tag}`)
    } catch (e) {
      errorCount++
      console.log(`FAILED ${r.name}${v.tag}: ${e.message}`)
    }
    if (errors.length) {
      errorCount += errors.length
      console.log(`  errors on ${r.name}${v.tag}:`)
      for (const e of errors) console.log(`    ${e}`)
    }
    await page.close()
  }
}

await browser.close()
console.log(errorCount === 0 ? 'done — no console/page errors' : `done — ${errorCount} problem(s)`)
