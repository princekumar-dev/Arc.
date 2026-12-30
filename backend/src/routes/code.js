import { Router } from 'express'
import { tracePython } from '../engine/tracer.js'

const router = Router()

/* ── Live Trending Prompts Cache (Hacker News top stories, 1h TTL) ── */
const CACHE_TTL_MS = 60 * 60 * 1000
let trendingCache = {
  fetchedAt: 0,
  titles: [],
}

const FALLBACK_POOL = [
  { tag: 'Workflow', text: 'Break a weekly research summary goal into a dependency-ordered task DAG' },
  { tag: 'Ops', text: 'Design retry backoff & checkpoint recovery for flaky background jobs' },
  { tag: 'Python', text: 'Show a Python decorator for exponential backoff with live trace' },
  { tag: 'Agents', text: 'Compare event-driven vs cron-scheduled autonomous task runners' },
  { tag: 'Data', text: 'Build a deduplication pipeline for newly collected research papers' },
  { tag: 'Safety', text: 'Design a human approval gate before irreversible API mutations' },
  { tag: 'Metrics', text: 'Explain how to measure deadline adherence and recovery rate cleanly' },
  { tag: 'Python', text: 'Trace memoized Fibonacci vs iterative DP with memory usage' },
  { tag: 'Reports', text: 'Draft an executive completion report template for automated workflows' },
  { tag: 'Architecture', text: 'How should persistent task state be structured in MongoDB?' },
  { tag: 'Scheduling', text: 'Handle changing task priorities without breaking DAG dependencies' },
  { tag: 'Monitoring', text: 'Create a lightweight anomaly check for stalled background workers' },
  { tag: 'Research', text: 'Score incoming articles for relevance using simple keyword & citation rules' },
  { tag: 'Automation', text: 'Design an incident root-cause pipeline with checkpointed stages' },
  { tag: 'Testing', text: 'Simulate mid-run worker crashes and verify clean task resumption' },
  { tag: 'Summary', text: 'Turn noisy execution logs into a clear 5-bullet progress update' },
]

function shuffle(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function cleanTitle(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\([^)]{1,20}\)$/, '')
    .trim()
}

function buildPromptFromTitle(title) {
  const full = String(title || '').replace(/\s+/g, ' ').trim()
  // Never truncate mid-word; keep the full headline if reasonably short
  let label = full
  if (label.length > 76) {
    const cut = label.lastIndexOf(' ', 74)
    label = `${label.slice(0, cut > 40 ? cut : 74).trim()}…`
  }
  const templates = [
    `Give me a clear deep-dive summary of "${full}" and why it matters.`,
    `Explain "${full}" with practical takeaways and context.`,
    `What should I understand about "${full}"? Break it down clearly.`,
    `Walk through the key ideas, risks, and implications of "${full}".`,
  ]
  const pick = templates[Math.floor(Math.random() * templates.length)]
  return {
    tag: 'Trending',
    label,
    prompt: pick,
  }
}

async function fetchTrendingTitles() {
  const now = Date.now()
  if (trendingCache.titles.length >= 8 && now - trendingCache.fetchedAt < CACHE_TTL_MS) {
    return trendingCache.titles
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', {
      signal: controller.signal,
    })
    if (!idsRes.ok) throw new Error('HN ids fetch failed')
    const ids = (await idsRes.json()).slice(0, 28)
    const items = await Promise.all(
      shuffle(ids)
        .slice(0, 14)
        .map(async (id) => {
          try {
            const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
              signal: controller.signal,
            })
            if (!r.ok) return null
            const data = await r.json()
            return data?.title ? cleanTitle(data.title) : null
          } catch {
            return null
          }
        }),
    )
    const titles = items.filter((t) => t && t.length >= 12)
    if (titles.length >= 4) {
      trendingCache = { fetchedAt: now, titles }
    }
    return trendingCache.titles
  } catch {
    return trendingCache.titles
  } finally {
    clearTimeout(timer)
  }
}

function buildFallbackStoryboard(rawText, subject = 'General') {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const candidates = []
  for (const line of lines) {
    if (line.startsWith('```') || line === '---') continue
    const h = line.match(/^#{1,4}\s+(.+)$/)
    const ol = line.match(/^\d+\.\s+(.+)$/)
    const ul = line.match(/^[-*•]\s+(.+)$/)
    if (h) candidates.push(h[1].replace(/\*\*/g, '').trim())
    else if (ol) candidates.push(ol[1].replace(/\*\*/g, '').trim())
    else if (ul) candidates.push(ul[1].replace(/\*\*/g, '').trim())
    if (candidates.length >= 6) break
  }

  if (candidates.length < 2) {
    const sentences = String(rawText || '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/[#*`]/g, '')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 16)
      .slice(0, 5)
    for (const s of sentences) candidates.push(s)
  }

  const picked = (candidates.length >= 2
    ? candidates
    : ['Receive input & context', 'Break down into stages', 'Execute & validate', 'Deliver final result']
  ).slice(0, 5)

  const nodeLabels = picked.map((p) => {
    const clean = p.split(':')[0].trim()
    return clean.length > 26 ? `${clean.slice(0, 23).trim()}…` : clean
  })

  const steps = picked.map((detail, idx) => ({
    step: idx + 1,
    title: nodeLabels[idx],
    detail: detail.length > 140 ? `${detail.slice(0, 137).trim()}…` : detail,
    tag: idx === 0 ? 'start' : idx === picked.length - 1 ? 'output' : 'stage',
    nodes: nodeLabels.map((lbl, nIdx) => ({
      id: `n${nIdx + 1}`,
      label: lbl,
      state: nIdx < idx ? 'done' : nIdx === idx ? 'active' : 'pending',
    })),
  }))

  return {
    source: 'parsed',
    title: `${subject} Visual Walkthrough`,
    summary: 'Animated step-by-step flow extracted from this response.',
    steps,
  }
}

/* ── 1. Live / Daily Trending Prompts ── */
router.get('/tutor/trending', async (_req, res) => {
  try {
    const titles = await fetchTrendingTitles()
    if (titles.length >= 4) {
      const picked = shuffle(titles).slice(0, 4).map(buildPromptFromTitle)
      return res.json({ source: 'live', items: picked })
    }
  } catch {
    // fall through
  }
  const picked = shuffle(FALLBACK_POOL)
    .slice(0, 4)
    .map((x) => ({ tag: x.tag, label: x.text, prompt: x.text }))
  return res.json({ source: 'daily', items: picked })
})

/* ── 2. AI Context-Aware Next-Step Follow-up Suggestions ── */
router.post('/tutor/suggestions', async (req, res) => {
  const { messages = [], subject = 'General', model = '' } = req.body || {}
  const recent = Array.isArray(messages)
    ? messages
      .slice(-4)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        text: String(m.text || '').slice(0, 350),
      }))
      .filter((m) => m.text.trim())
    : []

  const fallback = [
    'Break this into next action steps',
    'Show a runnable Python example',
    'Summarize the key risks & edge cases',
  ]

  const apiKey = (process.env.LLM_API_KEY || '').trim()
  const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
  if (!apiKey || recent.length === 0) {
    return res.json({ source: 'default', suggestions: fallback })
  }

  const transcript = recent
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
    .join('\n')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: (model && String(model).trim()) || process.env.LLM_MODEL || 'openai/gpt-4o-mini',
        max_tokens: 160,
        temperature: 0.6,
        messages: [
          {
            role: 'system',
            content: `You are Arc Console (mode: ${subject}). Given the recent chat, suggest EXACTLY 3 short, useful next-step follow-up prompts the user might click next. Each MUST be 4 to 8 words (under 48 characters), specific to the conversation topic. Respond ONLY with a valid JSON array of 3 strings, no markdown or explanation.`,
          },
          { role: 'user', content: transcript },
        ],
      }),
    })
    if (!resp.ok) throw new Error(`LLM status ${resp.status}`)
    const data = await resp.json()
    const raw = data?.choices?.[0]?.message?.content || ''
    const match = raw.match(/\[[\s\S]*\]/)
    if (match) {
      const parsed = JSON.parse(match[0])
      if (Array.isArray(parsed)) {
        const clean = parsed
          .map((s) => String(s || '').replace(/^["'\-\s]+|["'\s]+$/g, '').trim())
          .filter((s) => s.length >= 6 && s.length <= 68)
          .slice(0, 3)
        if (clean.length > 0) {
          return res.json({ source: 'ai', suggestions: clean })
        }
      }
    }
    return res.json({ source: 'default', suggestions: fallback })
  } catch {
    return res.json({ source: 'default', suggestions: fallback })
  } finally {
    clearTimeout(timer)
  }
})

/* ── 3. Concept / Workflow Whiteboard Storyboard Generator ── */
router.post('/tutor/visualize', async (req, res) => {
  const { text = '', subject = 'General', model = '' } = req.body || {}
  const cleaned = String(text || '').trim()
  if (!cleaned) {
    return res.status(400).json({ error: { message: 'Message text is required.' } })
  }

  const apiKey = (process.env.LLM_API_KEY || '').trim()
  const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
  if (!apiKey) {
    return res.json(buildFallbackStoryboard(cleaned, subject))
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 7000)
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: (model && String(model).trim()) || process.env.LLM_MODEL || 'openai/gpt-4o-mini',
        max_tokens: 480,
        temperature: 0.4,
        messages: [
          {
            role: 'system',
            content:
              'Convert the provided explanation into a simple animated whiteboard flow of 4 to 5 steps so anyone can understand it visually. Respond ONLY with valid JSON matching this exact shape: {"title":"Short Title","summary":"One line summary","steps":[{"title":"2-4 word node label","detail":"Clear 1-sentence explanation of what happens in this step","tag":"input|process|check|state|output"}]}. No markdown fences, no extra prose.',
          },
          { role: 'user', content: cleaned.slice(0, 1800) },
        ],
      }),
    })
    if (!resp.ok) throw new Error(`LLM status ${resp.status}`)
    const data = await resp.json()
    const raw = data?.choices?.[0]?.message?.content || ''
    const match = raw.match(/\{[\s\S]*\}/)
    if (match) {
      const parsed = JSON.parse(match[0])
      if (parsed && Array.isArray(parsed.steps) && parsed.steps.length >= 2) {
        const cleanSteps = parsed.steps.slice(0, 6).map((s, idx) => ({
          title: String(s.title || `Step ${idx + 1}`).slice(0, 32),
          detail: String(s.detail || '').slice(0, 160),
          tag: String(s.tag || 'stage').slice(0, 14),
        }))
        const labels = cleanSteps.map((s) => s.title)
        return res.json({
          source: 'ai',
          title: String(parsed.title || 'Visual Walkthrough').slice(0, 60),
          summary: String(parsed.summary || '').slice(0, 140),
          steps: cleanSteps.map((s, idx) => ({
            step: idx + 1,
            title: s.title,
            detail: s.detail,
            tag: s.tag,
            nodes: labels.map((lbl, nIdx) => ({
              id: `n${nIdx + 1}`,
              label: lbl,
              state: nIdx < idx ? 'done' : nIdx === idx ? 'active' : 'pending',
            })),
          })),
        })
      }
    }
    return res.json(buildFallbackStoryboard(cleaned, subject))
  } catch {
    return res.json(buildFallbackStoryboard(cleaned, subject))
  } finally {
    clearTimeout(timer)
  }
})

/* ── 4. Real-Time Python Whiteboard Code Tracer ── */
router.post('/code/trace', async (req, res) => {
  const { lang = 'python', code = '', entryCall = '' } = req.body || {}
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: { message: 'Code snippet is required.' } })
  }
  const normalized = String(lang).toLowerCase()
  if (normalized !== 'python' && normalized !== 'py') {
    return res.status(400).json({ error: { message: `Server trace currently supports Python (got ${lang}).` } })
  }

  try {
    const result = await tracePython(code, typeof entryCall === 'string' ? entryCall : '')
    return res.json(result)
  } catch (err) {
    return res.status(500).json({
      ok: false,
      lang: 'python',
      steps: [],
      error: err instanceof Error ? err.message : 'Trace failed.',
    })
  }
})

export default router
