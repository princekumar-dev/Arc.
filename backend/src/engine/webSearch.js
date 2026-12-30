/**
 * Zero-API-key live web search grounding for Arc Console.
 * Uses DuckDuckGo HTML snippets + Wikipedia summary API with strict timeouts.
 */

const WEB_HINT_RE =
  /\b(who|when|where|latest|news|today|recent|released?|release|died|death|dead|ending|plot|movie|film|show|season|cast|avengers|doomsday|2024|2025|2026|2027|trending|update|happened|price|score|winner|champion|version|ceo|acquired|launch|announced)\b/i

export function shouldSearchWeb(prompt) {
  const text = String(prompt || '').trim()
  if (text.length < 4 || text.length > 360) return false
  // Skip pure code / math snippets
  if (text.includes('```') || /^\s*(def |function |const |let |import |class )/.test(text)) {
    return false
  }
  return WEB_HINT_RE.test(text)
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function searchDuckDuckGo(query, signal) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  const resp = await fetch(url, {
    signal,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
    },
  })
  if (!resp.ok) return []
  const html = await resp.text()
  const results = []
  const titleRe = /<a[^>]+class="result__a"[^>]*>([\s\S]*?)<\/a>/g
  const snippetRe = /<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g

  const titles = [...html.matchAll(titleRe)].map((m) => decodeHtml(m[1]))
  const snippets = [...html.matchAll(snippetRe)].map((m) => decodeHtml(m[1]))

  for (let i = 0; i < Math.min(titles.length, 4); i++) {
    if (titles[i]) {
      results.push({
        source: 'Web',
        title: titles[i],
        snippet: snippets[i] || '',
      })
    }
  }
  return results
}

async function searchWikipedia(query, signal) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=2&srsearch=${encodeURIComponent(query)}`
  const resp = await fetch(url, {
    signal,
    headers: { 'User-Agent': 'ArcConsole/1.0' },
  })
  if (!resp.ok) return []
  const data = await resp.json()
  const hits = Array.isArray(data?.query?.search) ? data.query.search : []
  if (hits.length === 0) return []

  // Fetch fuller lead extract (+ Plot section when asking about story/deaths/ending)
  const topTitle = hits[0].title
  let topExtract = ''
  try {
    const wantsPlot = /\b(died|death|dead|kill|plot|ending|happen|story|spoiler)\b/i.test(query)
    const extUrl = wantsPlot
      ? `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(topTitle)}`
      : `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(topTitle)}`
    const extResp = await fetch(extUrl, {
      signal,
      headers: { 'User-Agent': 'ArcConsole/1.0' },
    })
    if (extResp.ok) {
      const extData = await extResp.json()
      const pages = extData?.query?.pages || {}
      const firstPage = Object.values(pages)[0]
      if (firstPage && firstPage.extract) {
        const full = String(firstPage.extract)
        if (wantsPlot) {
          const intro = full.split(/\n==\s*/)[0].replace(/\s+/g, ' ').trim().slice(0, 500)
          const plotMatch = full.match(/==\s*Plot\s*==([\s\S]{0,2200}?)(?=\n==[^=]|$)/i)
          const plot = plotMatch ? plotMatch[1].replace(/\s+/g, ' ').trim().slice(0, 1800) : ''
          topExtract = plot ? `${intro}\nPlot: ${plot}` : intro
        } else {
          topExtract = full.replace(/\s+/g, ' ').trim().slice(0, 900)
        }
      }
    }
  } catch {
    // keep snippet fallback
  }

  return hits.map((h, idx) => ({
    source: 'Wikipedia',
    title: decodeHtml(h.title),
    snippet: idx === 0 && topExtract ? topExtract : decodeHtml(h.snippet),
  }))
}

export async function fetchWebContext(prompt) {
  if (!shouldSearchWeb(prompt)) return ''

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3600)
  try {
    const [ddgRes, wikiRes] = await Promise.allSettled([
      searchDuckDuckGo(prompt, controller.signal),
      searchWikipedia(prompt, controller.signal),
    ])

    const items = []
    if (ddgRes.status === 'fulfilled') items.push(...ddgRes.value)
    if (wikiRes.status === 'fulfilled') items.push(...wikiRes.value)

    if (items.length === 0) return ''

    const unique = []
    const seen = new Set()
    for (const item of items) {
      const key = item.title.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(item)
      if (unique.length >= 5) break
    }

    return unique
      .map((it, idx) => `${idx + 1}. [${it.source}] ${it.title}${it.snippet ? ` — ${it.snippet}` : ''}`)
      .join('\n')
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
  }
}
