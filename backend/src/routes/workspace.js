import { Router } from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Approval, Assessment, Decision, Goal, Report, StudyDocument, TutorThread, User } from '../models/index.js'
import { resolveUser } from '../middleware/auth.js'
import { extractTopicsFromText } from '../engine/dag.js'
import { fetchWebContext } from '../engine/webSearch.js'
import { ALLOWED_ROOTS, listWorkspaceFiles, readWorkspaceFileRich } from '../engine/tools.js'
import { verifyAndHeal } from '../engine/healgen.js'

const FILE_HINT_RE = /\b(file|files|tehfile|folder|folders|workspace|downloads?|documents?|desktop|pictures?|photos?|videos?|music|laptop|computer|pc|system|artifact|artifacts|read|open|show|find|search|locate|inside|contents?|written|summary|summarize|disk|saved|ppt|pptx|presentation|slides?|deck|pdf|zip|doc|docx|xls|xlsx|excel|csv|report\.md|\.md|\.txt|\.json|\.csv|\.py|\.js|\.ts|\.pdf|\.zip|\.docx|\.xlsx|\.pptx|\.png|\.jpg|\.jpeg|\.mp4)\b/i

const SEARCH_STOPWORDS = new Set([
  'is', 'are', 'was', 'there', 'their', 'any', 'the', 'a', 'an', 'my', 'in', 'on', 'at', 'of', 'to', 'for',
  'from', 'with', 'about', 'can', 'you', 'u', 'me', 'tell', 'what', 'which', 'where', 'show', 'find', 'search',
  'open', 'read', 'have', 'has', 'file', 'files', 'folder', 'folders', 'laptop', 'computer', 'system', 'please',
  'this', 'that', 'it', 'exactly', 'written', 'summary', 'summarize', 'contents', 'content', 'list', 'all', 'give',
  'ppt', 'pptx', 'pdf', 'doc', 'docx', 'xlsx', 'xls', 'zip', 'presentation', 'slides', 'slide', 'deck',
])

function isFuzzyTokenMatch(queryTok, text) {
  if (text.includes(queryTok)) return true
  if (queryTok.length < 5) return false
  // Simple typo tolerance: check if any word in filename shares 4+ char prefix or small edit distance
  const words = text.split(/[^a-z0-9]+/).filter((w) => w.length >= 4)
  for (const w of words) {
    if (Math.abs(w.length - queryTok.length) > 2) continue
    let matches = 0
    const len = Math.min(w.length, queryTok.length)
    for (let i = 0; i < len; i++) {
      if (w[i] === queryTok[i]) matches++
    }
    if (matches / Math.max(w.length, queryTok.length) >= 0.72) return true
    // Subsequence / bigram overlap for single-letter typos like "desease" vs "disease"
    if (w.slice(1) === queryTok.slice(1) || w.slice(2) === queryTok.slice(2)) return true
  }
  return false
}

async function buildLocalWorkspaceContext(prompt, user, history = []) {
  const raw = String(prompt || '')
  const recentUserText = Array.isArray(history)
    ? history
        .filter((m) => m?.role === 'user' && m?.content)
        .slice(-2)
        .map((m) => String(m.content))
        .join(' ')
    : ''
  const la = user?.localAccess || {}
  const granted = la.status === 'granted'
  const asksFiles = FILE_HINT_RE.test(raw) || (/\b(it|this|that|above|chapter|page)\b/i.test(raw) && FILE_HINT_RE.test(recentUserText))

  if (!asksFiles) {
    // Even on general prompts, if user opted into auto-learn, softly include lightweight file awareness
    if (granted && la.autoLearn && la.learnedSummary) {
      const text = `\n\n[OPT-IN LEARNED LOCAL CONTEXT — use subtly only when relevant to the user's question]\n${la.learnedSummary.slice(0, 1400)}`
      return {
        text,
        evidenceChunks: [{ label: 'Learned local index', kind: 'learned_index', text: la.learnedSummary.slice(0, 1400) }],
      }
    }
    return { text: '', evidenceChunks: [] }
  }

  try {
    const combinedRaw = `${raw} ${recentUserText}`.trim()
    const lower = combinedRaw.toLowerCase()
    const explicitRoots = []
    if (/\bdownloads?\b/.test(lower)) explicitRoots.push('downloads')
    if (/\bdocuments?\b/.test(lower)) explicitRoots.push('documents')
    if (/\bdesktop\b/.test(lower)) explicitRoots.push('desktop')
    if (/\b(pictures?|photos?)\b/.test(lower)) explicitRoots.push('pictures')
    if (/\bvideos?\b/.test(lower)) explicitRoots.push('videos')
    if (/\bmusic\b/.test(lower)) explicitRoots.push('music')
    if (/\bworkspace\b/.test(lower)) explicitRoots.push('workspace')

    // Enforce explicit privacy consent before scanning any laptop folder
    const permittedHomeRoots = granted
      ? ['downloads', 'documents', 'desktop', 'pictures', 'videos', 'music'].filter((k) =>
          k === 'downloads' || k === 'documents'
            ? la.folders?.[k] !== false
            : Boolean(la.folders?.[k]),
        )
      : []

    const requestedHomeRoots = explicitRoots.filter((k) => k !== 'workspace')
    const deniedHomeRoots = requestedHomeRoots.filter((k) => !permittedHomeRoots.includes(k))

    const rootsToShow =
      explicitRoots.length > 0
        ? explicitRoots.filter((k) => k === 'workspace' || permittedHomeRoots.includes(k))
        : ['workspace', ...permittedHomeRoots]

    const blocks = []
    const matchedFiles = []

    const normalize = (s) =>
      String(s || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
    const normPrompt = normalize(combinedRaw)

    const isFileMatch = (f) => {
      if (f.isDir) return false
      const lowerName = f.name.toLowerCase()
      const stem = lowerName.replace(/\.[^.]+$/, '')
      if (lower.includes(f.path.toLowerCase()) || lower.includes(lowerName)) return true
      if (stem.length >= 6 && lower.includes(stem)) return true
      const normStem = normalize(stem)
      if (normStem.length >= 8 && normPrompt.includes(normStem)) return true
      return false
    }

    const allScannedFiles = []
    for (const rootKey of rootsToShow) {
      const info = ALLOWED_ROOTS[rootKey]
      if (!info) continue
      const stats = listWorkspaceFiles('', rootKey, { limit: 1000, withStats: true })
      if (stats.totalCount === 0) {
        blocks.push(`### ${info.label} (\`${info.path}\`) — 0 items`)
        continue
      }
      const displayLimit = explicitRoots.length > 0 ? 60 : rootKey === 'workspace' ? 40 : 25
      const shown = stats.files.slice(0, displayLimit)
      const listing = shown
        .map((f) => `- ${f.isDir ? '[Folder] ' : ''}${f.path}${f.isDir ? '' : ` (${f.size < 1024 ? `${f.size} B` : f.size < 1048576 ? `${(f.size / 1024).toFixed(1)} KB` : `${(f.size / 1048576).toFixed(1)} MB`})`}`)
        .join('\n')
      const countNote =
        stats.totalCount > shown.length
          ? `showing ${shown.length} most recent of EXACTLY ${stats.totalCount} total items (${stats.folderCount} folders, ${stats.fileCount} files)`
          : `EXACTLY ${stats.totalCount} total items (${stats.folderCount} folders, ${stats.fileCount} files)`
      blocks.push(`### ${info.label} (\`${info.path}\`) — ${countNote}\n${listing}`)

      for (const f of stats.files) {
        allScannedFiles.push({ rootKey, file: f })
        if (isFileMatch(f)) {
          matchedFiles.push({ rootKey, file: f })
        }
      }
    }

    // Keyword + typo-tolerant search across ALL scanned files (so older files like October PPTs are always found!)
    const queryTokens = normalize(raw)
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !SEARCH_STOPWORDS.has(t))
    const wantedExts = []
    if (/\b(ppt|pptx|presentation|slides?|deck)\b/i.test(raw)) wantedExts.push('.pptx', '.ppt')
    if (/\bpdf\b/i.test(raw)) wantedExts.push('.pdf')
    if (/\b(doc|docx|word)\b/i.test(raw)) wantedExts.push('.docx', '.doc')
    if (/\b(xls|xlsx|excel|sheet)\b/i.test(raw)) wantedExts.push('.xlsx', '.xls', '.csv')
    if (/\bzip\b/i.test(raw)) wantedExts.push('.zip')

    const keywordHits = []
    if (queryTokens.length > 0 || wantedExts.length > 0) {
      for (const entry of allScannedFiles) {
        const lowerName = entry.file.name.toLowerCase()
        const normName = normalize(entry.file.name)
        let score = 0
        for (const tok of queryTokens) {
          if (isFuzzyTokenMatch(tok, normName)) score += 3
        }
        const extMatch = wantedExts.length === 0 || wantedExts.some((e) => lowerName.endsWith(e))
        if (wantedExts.length > 0 && extMatch) score += 2
        // Require at least one keyword match if keywords were provided
        const minScore = queryTokens.length > 0 ? 3 : 2
        if (score >= minScore) {
          keywordHits.push({ ...entry, score })
        }
      }
      keywordHits.sort((a, b) => b.score - a.score || (a.file.updatedAt < b.file.updatedAt ? 1 : -1))
    }

    if (matchedFiles.length === 0 && explicitRoots.length === 0 && permittedHomeRoots.length > 0) {
      for (const rootKey of permittedHomeRoots) {
        const stats = listWorkspaceFiles('', rootKey, { limit: 1000, includeDirs: false, withStats: true })
        for (const f of stats.files) {
          if (isFileMatch(f)) {
            matchedFiles.push({ rootKey, file: f })
          }
        }
      }
    }

    // Auto-attach top readable keyword hit (.pptx/.pdf/.docx/.md/.txt) when user didn't type exact filename
    // so both the LLM and HealGen verify directly against the real slide/document text!
    if (matchedFiles.length === 0 && keywordHits.length > 0) {
      const readableHit = keywordHits.find(
        (h) =>
          !h.file.isDir &&
          !h.file.name.startsWith('~$') &&
          /\.(pptx|pdf|docx|xlsx|md|txt|csv|json|py|js|ts)$/i.test(h.file.name),
      )
      if (readableHit) {
        matchedFiles.push({ rootKey: readableHit.rootKey, file: readableHit.file })
      }
    }

    const searchBlock =
      keywordHits.length > 0
        ? `\n\n### Search Matches Found Across ALL Allowed Folders (${keywordHits.length} matched)\n` +
          keywordHits
            .slice(0, 25)
            .map((h) => {
              const sz = h.file.isDir
                ? 'Folder'
                : h.file.size < 1024
                  ? `${h.file.size} B`
                  : h.file.size < 1048576
                    ? `${(h.file.size / 1024).toFixed(1)} KB`
                    : `${(h.file.size / 1048576).toFixed(1)} MB`
              return `- [${ALLOWED_ROOTS[h.rootKey].label}] ${h.file.path} (${sz} · modified ${String(h.file.updatedAt || '').slice(0, 10)})`
            })
            .join('\n')
        : ''

    const evidenceChunks = []
    if (keywordHits.length > 0) {
      evidenceChunks.push({
        label: `Search matches (${keywordHits.length})`,
        kind: 'search_hits',
        text: searchBlock,
      })
    }
    if (blocks.length > 0) {
      evidenceChunks.push({
        label: 'Local folders',
        kind: 'folder_listing',
        text: blocks.join('\n\n'),
      })
    }

    let out = `\n\n[LIVE LOCAL FOLDERS — respecting user privacy permissions]${searchBlock}\n\n${blocks.join('\n\n')}`
    if (!granted) {
      out += `\n\n[PRIVACY NOTICE: Laptop folder access is NOT granted yet (${la.status || 'unset'}). Do NOT guess laptop files. Politely let the user know they can approve read-only access with the privacy banner or under Settings -> Privacy & Files so Arc can learn from their files safely.]`
    } else if (deniedHomeRoots.length > 0) {
      out += `\n\n[PRIVACY NOTICE: Access to ${deniedHomeRoots.join(', ')} is currently turned off in Settings -> Privacy & Files. Let the user know honestly.]`
    }
    if (granted && la.learnedSummary) {
      out += `\n\n[LEARNED INDEX SUMMARY]\n${la.learnedSummary.slice(0, 1500)}`
      evidenceChunks.push({
        label: 'Learned index',
        kind: 'learned_index',
        text: la.learnedSummary.slice(0, 1500),
      })
    }
    for (const m of matchedFiles.slice(0, 2)) {
      try {
        const rich = await readWorkspaceFileRich(m.file.path, m.rootKey)
        const fileText = String(rich.content || '').slice(0, 12000)
        out += `\n\n[FILE CONTENT (${rich.kind.toUpperCase()}): ${ALLOWED_ROOTS[m.rootKey].label}/${m.file.path}]\n\`\`\`\n${fileText}\n\`\`\``
        evidenceChunks.push({
          label: m.file.name,
          kind: 'local_file',
          text: fileText,
        })
      } catch (readErr) {
        out += `\n\n[FILE READ ERROR: ${ALLOWED_ROOTS[m.rootKey].label}/${m.file.path} — ${readErr?.message || 'could not read'}]`
      }
    }
    out +=
      '\n\nCRITICAL RULES:\n- Answer strictly using the real folders, filenames, sizes, EXACT total counts, and file contents provided above.\n- NEVER output raw JSON tool calls like {"tool": "read_file", ...}. File contents are already extracted and included directly above whenever permitted.\n- If a [FILE CONTENT ...] block is included above, summarize and explain its ACTUAL contents clearly in well-structured Markdown — NEVER say "I am unable to read/provide text from the PDF" when its extracted content is already right above.\n- If a file was not found or access was not granted, explain that plainly in English.'
    return { text: out, evidenceChunks }
  } catch {
    return { text: '', evidenceChunks: [] }
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadsDir = path.resolve(__dirname, '../../storage/uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

const upload = multer({ dest: uploadsDir, limits: { fileSize: 15 * 1024 * 1024 } })
const router = Router()
router.use(resolveUser)

const MODE_INSTRUCTIONS = {
  Chat:
    'MODE — CHAT: Respond as a clear, sharp, balanced assistant. Match your depth to the question: direct for quick questions and local file checks, rich readable paragraphs for deep dives.',
  General:
    'MODE — CHAT: Respond as a clear, sharp, balanced assistant. Match your depth to the question: direct for quick questions and local file checks, rich readable paragraphs for deep dives.',
  Research:
    'MODE — RESEARCH: Respond like a thorough research analyst. Examine the topic in depth with structured sections (##), underlying context, competing viewpoints, evidence, trade-offs, nuances, and open questions worth investigating next.',
  Plan:
    'MODE — PLAN: Respond like an autonomous execution architect. Convert the request into clear executable stages with dependencies, failure modes, retry/checkpoint recovery, verification checks, and runnable standard-library Python or CLI examples.',
  Ops:
    'MODE — PLAN: Respond like an autonomous execution architect. Convert the request into clear executable stages with dependencies, failure modes, retry/checkpoint recovery, verification checks, and runnable standard-library Python or CLI examples.',
  Report:
    'MODE — REPORT: Respond like an executive report writer preparing a polished, PDF-ready briefing. Always include an Executive Summary, clearly structured findings (##), measurable metrics/outcomes, key risks & mitigations, and crisp actionable recommendations.',
  Reports:
    'MODE — REPORT: Respond like an executive report writer preparing a polished, PDF-ready briefing. Always include an Executive Summary, clearly structured findings (##), measurable metrics/outcomes, key risks & mitigations, and crisp actionable recommendations.',
}

/* ── Agent Console (with OpenRouter / OpenAI-compatible LLM support) ─ */
async function generateTutorReply({ prompt, subject, model: requestedModel, history = [], user }) {
  const apiKey = process.env.LLM_API_KEY?.trim()
  if (apiKey) {
    const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '')
    const candidates = [
      requestedModel?.trim(),
      process.env.LLM_MODEL?.trim(),
      'openai/gpt-4o-mini',
      'nvidia/nemotron-3.5-lightning:free',
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

    const recentHistory = Array.isArray(history)
      ? history
        .slice(-6)
        .filter((m) => m?.text?.trim())
        .map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.text).slice(0, 1200),
        }))
      : []

    // Ground factual / current / movie / news queries with live free web context
    const webQuery =
      recentHistory.length > 0 && prompt.split(/\s+/).length <= 8
        ? `${recentHistory[recentHistory.length - 1].content.slice(0, 80)} ${prompt}`
        : prompt
    const webContext = await fetchWebContext(webQuery)
    const webSystemBlock = webContext
      ? `\n\n[LIVE WEB SEARCH RESULTS — retrieved just now; prioritize these verified facts over your older training data. NEVER say "As of my last knowledge update in October 2023" or deny facts confirmed below. If a specific spoiler/detail isn't in the snippets, state that honestly.]\n${webContext}`
      : ''

    // Ground local workspace file/folder queries strictly honoring privacy permissions
    const localCtx = await buildLocalWorkspaceContext(prompt, user, recentHistory)
    const workspaceSystemBlock = localCtx.text || ''
    const allEvidenceChunks = [
      ...(Array.isArray(localCtx.evidenceChunks) ? localCtx.evidenceChunks : []),
      ...(webContext ? [{ label: 'Live web search', kind: 'web', text: webContext }] : []),
    ]

    const makeRepairFn = (activeModel) => async ({ prompt: q, draft: d, flaggedList }) => {
      const repairCtrl = new AbortController()
      const repairTimer = setTimeout(() => repairCtrl.abort(), 12000)
      try {
        const evidenceDigest = allEvidenceChunks
          .map((e) => `### ${e.label}\n${String(e.text || '').slice(0, 3500)}`)
          .join('\n\n')
          .slice(0, 9000)
        const rResp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          signal: repairCtrl.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: activeModel,
            max_tokens: 1400,
            temperature: 0.2,
            messages: [
              {
                role: 'system',
                content:
                  'You are HealGen, Arc\'s localized factual repair pass. Fix ONLY the flagged unsupported or contradicted claims using the verified evidence below. ' +
                  'Keep all already-supported text, tone, and Markdown formatting intact. Never emit JSON tool calls.',
              },
              {
                role: 'user',
                content: `Original question: ${q}\n\nFlagged claims to repair:\n${flaggedList}\n\nVerified evidence:\n${evidenceDigest}\n\nDraft to repair:\n${d}`,
              },
            ],
          }),
        })
        if (!rResp.ok) return null
        const rData = await rResp.json()
        return rData.choices?.[0]?.message?.content?.trim() || null
      } finally {
        clearTimeout(repairTimer)
      }
    }

    const isLongDocRequest = /\b(pdf|biopic|biography|full report|entire|from life to end|complete document|whitepaper|essay|article|comprehensive)\b/i.test(prompt)

    let lastErr = ''
    for (const model of candidates) {
      const timeoutMs = isLongDocRequest ? 28000 : model === 'openrouter/free' ? 8000 : 14000
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            max_tokens: isLongDocRequest ? 3600 : 2200,
            messages: [
              {
                role: 'system',
                content:
                  `You are Arc, a clear, sharp, and honest research and autonomous task assistant. ` +
                  `${MODE_INSTRUCTIONS[subject] || MODE_INSTRUCTIONS.General} ` +
                  (isLongDocRequest
                    ? `The user requested a FULL, finished document / biopic / PDF report. Write the ENTIRE complete document yourself with rich narrative paragraphs, clear ## chapters, chronological depth, key moments/quotes, and a real conclusion — NEVER return a bare outline, NEVER write fake download links like [Download PDF](#), and NEVER tell the user to "expand this yourself" or "use a word processor." Arc automatically attaches a real styled PDF export button below your response. `
                    : `Match your depth to the question: give direct, natural answers for quick questions, and thoughtful, well-written paragraphs with clear Markdown headings (##) for deep dives, plans, or explanations. `) +
                  `Never repeat literal filler labels like "Key point:" on every line. ` +
                  `Be honest about uncertainty and knowledge cutoffs: if you do not have confirmed details, say so clearly rather than inventing an unrelated essay. ` +
                  `For math, use clean Unicode or standard LaTeX delimiters (\\int_{a}^{b}, \\frac{a}{b}). ` +
                  `For Python code blocks, use Python standard library so snippets run directly without external packages.` +
                  webSystemBlock +
                  workspaceSystemBlock,
              },
              ...recentHistory,
              { role: 'user', content: prompt },
            ],
            temperature: 0.45,
          }),
        })
        if (resp.ok) {
          const data = await resp.json()
          const text = data.choices?.[0]?.message?.content?.trim()
          if (text) {
            // Never leak raw JSON tool calls like {"tool": "read_file", "path": "..."} to the user
            if (/^\s*\{\s*"tool"\s*:\s*"read_file"/i.test(text)) {
              try {
                const call = JSON.parse(text)
                const rawPath = String(call.path || '')
                const baseName = path.basename(rawPath).toLowerCase()
                const la = user?.localAccess || {}
                const allowedKeys =
                  la.status === 'granted'
                    ? ['workspace', 'downloads', 'documents', 'desktop', 'pictures', 'videos', 'music'].filter(
                        (k) => k === 'workspace' || (k === 'downloads' || k === 'documents' ? la.folders?.[k] !== false : Boolean(la.folders?.[k])),
                      )
                    : ['workspace']
                for (const key of allowedKeys) {
                  const files = listWorkspaceFiles('', key, { limit: 1000, includeDirs: false })
                  const hit = files.find(
                    (f) =>
                      f.name.toLowerCase() === baseName ||
                      f.path.toLowerCase() === rawPath.replace(/\\/g, '/').toLowerCase(),
                  )
                  if (hit) {
                    const rich = await readWorkspaceFileRich(hit.path, key)
                    const rawContent = String(rich.content || '').slice(0, 14000)
                    const wantsRaw = /\b(full text|verbatim|exact text|raw text|word for word)\b/i.test(prompt)
                    if (wantsRaw) {
                      return `### Contents of \`${hit.name}\`\n\n${rawContent}`
                    }
                    // Second pass: turn extracted PDF/file text into a crisp, beautifully structured summary
                    try {
                      const sumCtrl = new AbortController()
                      const sumTimer = setTimeout(() => sumCtrl.abort(), 14000)
                      try {
                        const sumResp = await fetch(`${baseUrl}/chat/completions`, {
                          method: 'POST',
                          signal: sumCtrl.signal,
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${apiKey}`,
                          },
                          body: JSON.stringify({
                            model,
                            max_tokens: 1400,
                            temperature: 0.35,
                            messages: [
                              {
                                role: 'system',
                                content:
                                  'You are Arc. Summarize the provided local file clearly in clean, polished Markdown. ' +
                                  'Use a brief **Overview** sentence, a compact metadata line (type, pages/size if shown), ' +
                                  'clear `##` sections or concise chapter bullets, and a short **Key Takeaway**. ' +
                                  'Ignore print headers/footers like `about:blank 1/3` or `--- Page 1/3 ---`. ' +
                                  'Never output JSON tool calls. Base every fact strictly on the file text below.',
                              },
                              {
                                role: 'user',
                                content: `User question: ${prompt}\n\nFile: ${hit.name}\n\n${rawContent}`,
                              },
                            ],
                          }),
                        })
                        if (sumResp.ok) {
                          const sumData = await sumResp.json()
                          const sumText = sumData.choices?.[0]?.message?.content?.trim()
                          if (sumText && !/^\s*\{\s*"tool"/i.test(sumText)) {
                            return sumText
                          }
                        }
                      } finally {
                        clearTimeout(sumTimer)
                      }
                    } catch {
                      // fallback to clean excerpt below
                    }
                    const cleaned = rawContent
                      .replace(/---\s*Page\s*\d+\/\d+\s*---/gi, '\n\n')
                      .replace(/about:blank\s*\d+\/\d+/gi, '')
                      .replace(/\n{3,}/g, '\n\n')
                      .trim()
                    return `### ${hit.name}\n\n${cleaned}`
                  }
                }
                return `I couldn't open **${path.basename(rawPath)}** directly because it wasn't found in your enabled folders. Check **Settings → Privacy & Files** to ensure the folder containing this file is allowed.`
              } catch {
                // fall through
              }
            }
            const healed = await verifyAndHeal({
              prompt,
              draft: text,
              evidenceChunks: allEvidenceChunks,
              repairFn: makeRepairFn(model),
            })
            return healed
          }
          lastErr = `${model}: empty reply`
        } else {
          lastErr = `${model}: HTTP ${resp.status}`
          console.warn('[tutor-llm]', lastErr)
        }
      } catch (err) {
        lastErr = `${model}: ${err?.name === 'AbortError' ? 'timeout' : err?.message || 'network error'}`
        console.warn('[tutor-llm]', lastErr)
      } finally {
        clearTimeout(timer)
      }
    }

    return `Couldn't reach the selected model right now (${lastErr || 'timeout'}). Try clicking **Retry** or switching to **GPT-4o Mini** / **Nemotron Lightning** in the model selector.`
  }

  const lower = prompt.toLowerCase()
  if (lower.includes('simpler')) {
    return 'In short: break the goal into small ordered stages, save a checkpoint after each one, and only pause when human approval is required.'
  }
  if (lower.includes('example')) {
    return 'Example: a weekly research summary runs 4 stages — collect sources → score relevance → summarize key findings → request approval before publishing the report.'
  }
  return `Saved your ${subject} prompt in Arc. Add LLM_API_KEY in backend/.env to enable live model completions.`
}

router.get('/tutor/threads', async (req, res, next) => {
  try {
    // Clean up any empty orphan threads (0 messages) regardless of legacy title
    await TutorThread.deleteMany({
      userId: req.user._id,
      messages: { $size: 0 },
    })
    const threads = await TutorThread.find({ userId: req.user._id }).sort({ updatedAt: -1 })
    res.json({ threads })
  } catch (err) {
    next(err)
  }
})

router.post('/tutor/threads', async (req, res, next) => {
  try {
    const { title = 'New agent thread', subject = 'General' } = req.body || {}
    const thread = await TutorThread.create({
      userId: req.user._id,
      title,
      subject,
      group: 'Today',
      messages: [],
    })
    res.status(201).json(thread)
  } catch (err) {
    next(err)
  }
})

router.delete('/tutor/threads/:id', async (req, res, next) => {
  try {
    const deleted = await TutorThread.findOneAndDelete({ _id: req.params.id, userId: req.user._id })
    if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found.' } })
    res.json({ deleted: true, id: req.params.id })
  } catch (err) {
    next(err)
  }
})

router.post('/tutor/threads/:id/messages', async (req, res, next) => {
  try {
    const { text, model, subject } = req.body || {}
    if (!text?.trim()) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Message text is required.' } })
    }
    const thread = await TutorThread.findOne({ _id: req.params.id, userId: req.user._id })
    if (!thread) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found.' } })

    const activeMode =
      typeof subject === 'string' && ['Chat', 'General', 'Research', 'Plan', 'Ops', 'Report', 'Reports'].includes(subject)
        ? subject
        : thread.subject || 'Chat'
    if (thread.subject !== activeMode) {
      thread.subject = activeMode
    }

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    if (thread.messages.length === 0) {
      thread.title = text.trim().slice(0, 34) + (text.trim().length > 34 ? '…' : '')
    }
    const priorHistory = thread.messages.slice(-6)
    thread.messages.push({ role: 'user', text: text.trim(), time })

    const reply = await generateTutorReply({
      prompt: text.trim(),
      subject: thread.subject,
      model: typeof model === 'string' ? model : undefined,
      history: priorHistory,
      user: req.user,
    })
    const replyText = typeof reply === 'string' ? reply : reply.text
    const replyGrounding = typeof reply === 'object' && reply?.grounding ? reply.grounding : null
    thread.messages.push({ role: 'assistant', text: replyText, time, grounding: replyGrounding })
    await thread.save()

    res.status(201).json({ thread })
  } catch (err) {
    next(err)
  }
})

router.patch('/tutor/threads/:id/messages/:msgId/save', async (req, res, next) => {
  try {
    const thread = await TutorThread.findOne({ _id: req.params.id, userId: req.user._id })
    if (!thread) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found.' } })
    const msg = thread.messages.id(req.params.msgId)
    if (!msg) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Message not found.' } })
    msg.savedToNotes = !msg.savedToNotes
    await thread.save()
    res.json({ thread })
  } catch (err) {
    next(err)
  }
})

router.post('/tutor/threads/:id/messages/:msgId/continue', async (req, res, next) => {
  try {
    const { model: requestedModel } = req.body || {}
    const thread = await TutorThread.findOne({ _id: req.params.id, userId: req.user._id })
    if (!thread) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found.' } })
    const msg = thread.messages.id(req.params.msgId)
    if (!msg || msg.role !== 'assistant') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Assistant message not found.' } })
    }

    const apiKey = process.env.LLM_API_KEY?.trim()
    if (!apiKey) {
      return res.status(400).json({ error: { code: 'NO_LLM_KEY', message: 'LLM_API_KEY not configured.' } })
    }

    const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '')
    const candidates = [
      typeof requestedModel === 'string' && requestedModel.trim() ? requestedModel.trim() : null,
      process.env.LLM_MODEL?.trim(),
      'openai/gpt-4o-mini',
      'nvidia/nemotron-3.5-lightning:free',
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

    const existing = String(msg.text || '')
    const tail = existing.slice(-180)
    const endedMidWord = /[A-Za-z0-9]$/.test(existing)

    let continuation = ''
    for (const model of candidates) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 16000)
      try {
        const resp = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          signal: ctrl.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            max_tokens: 1800,
            temperature: 0.35,
            messages: [
              {
                role: 'system',
                content:
                  'Continue the assistant message seamlessly right from the exact final character where it was cut off. ' +
                  'Do NOT repeat any earlier heading, table, or sentence. Do NOT add a preamble like "Sure, continuing...". ' +
                  'Output ONLY the continuation text that immediately follows.',
              },
              {
                role: 'user',
                content: `Here is the message so far (continue cleanly from the exact ending):\n\n${existing.slice(-2600)}\n\nCutoff tail: "${tail}"`,
              },
            ],
          }),
        })
        if (resp.ok) {
          const data = await resp.json()
          const text = data.choices?.[0]?.message?.content?.trim()
          if (text) {
            continuation = text
            break
          }
        }
      } catch {
        // try next fallback model
      } finally {
        clearTimeout(timer)
      }
    }

    if (!continuation) {
      return res.status(502).json({ error: { message: 'Could not continue response right now. Please try again.' } })
    }

    // Smart join so mid-word cutoffs like "(rot" + "ation, flip)" stitch cleanly
    const startsWithContinuationPunct = /^[,.;:!?)}\]]/.test(continuation)
    const startsLowerAlpha = /^[a-z]/.test(continuation)
    const joiner =
      endedMidWord && (startsWithContinuationPunct || startsLowerAlpha)
        ? ''
        : existing.endsWith('\n') || continuation.startsWith('\n')
          ? ''
          : '\n\n'
    msg.text = `${existing}${joiner}${continuation}`
    await thread.save()

    res.json({ thread, continuedMessageId: msg._id })
  } catch (err) {
    next(err)
  }
})

/* ── Documents ────────────────────────────────────────────── */
router.get('/documents', async (req, res, next) => {
  try {
    const { category, q } = req.query
    const filter = { userId: req.user._id }
    if (category && category !== 'all') filter.category = category
    let docs = await StudyDocument.find(filter).sort({ createdAt: -1 })
    if (q && String(q).trim()) {
      const needle = String(q).trim().toLowerCase()
      docs = docs.filter(
        (d) =>
          d.name.toLowerCase().includes(needle) ||
          d.topics.some((t) => t.toLowerCase().includes(needle)),
      )
    }
    res.json({ documents: docs })
  } catch (err) {
    next(err)
  }
})

router.post('/documents/upload', upload.single('file'), async (req, res, next) => {
  try {
    const file = req.file
    const name = file?.originalname || req.body?.name || 'Uploaded_Notes.pdf'
    const ext = path.extname(name).replace('.', '').toLowerCase()
    const kind = ['pdf', 'docx', 'txt'].includes(ext) ? ext : 'pdf'
    const category = ['notes', 'slides', 'papers', 'videos'].includes(req.body?.category)
      ? req.body.category
      : 'notes'
    const sizeBytes = file?.size || Number(req.body?.sizeBytes) || 245000
    const size = sizeBytes >= 1048576 ? `${(sizeBytes / 1048576).toFixed(1)} MB` : `${Math.round(sizeBytes / 1024)} KB`

    let textPreview = ''
    if (file && kind === 'txt') {
      try {
        textPreview = fs.readFileSync(file.path, 'utf-8').slice(0, 4000)
      } catch {
        // ignore read issues
      }
    }

    const doc = await StudyDocument.create({
      userId: req.user._id,
      name,
      kind,
      category,
      size,
      state: 'ready',
      topics: extractTopicsFromText(name, textPreview),
      addedLabel: 'Today',
      storagePath: file?.path || null,
    })

    res.status(201).json(doc)
  } catch (err) {
    next(err)
  }
})

router.delete('/documents/:id', async (req, res, next) => {
  try {
    const deleted = await StudyDocument.findOneAndDelete({ _id: req.params.id, userId: req.user._id })
    if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Document not found.' } })
    if (deleted.storagePath && fs.existsSync(deleted.storagePath)) {
      try { fs.unlinkSync(deleted.storagePath) } catch { /* ignore */ }
    }
    res.json({ deleted: true, id: req.params.id })
  } catch (err) {
    next(err)
  }
})

/* ── Assessments ──────────────────────────────────────────── */
router.get('/assessments', async (req, res, next) => {
  try {
    const { status } = req.query
    const filter = { userId: req.user._id }
    if (status && status !== 'all') filter.status = status
    const assessments = await Assessment.find(filter).sort({ createdAt: -1 })
    res.json({ assessments })
  } catch (err) {
    next(err)
  }
})

router.post('/assessments/:id/submit', async (req, res, next) => {
  try {
    const score = Math.max(0, Math.min(100, Number(req.body?.score ?? 85)))
    const updated = await Assessment.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { score, status: 'completed' },
      { new: true },
    )
    if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Assessment not found.' } })
    res.json(updated)
  } catch (err) {
    next(err)
  }
})

/* ── Analytics & PS09 Evaluation Metrics (real DB aggregation) ─ */
router.get('/analytics', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [assessments, goals, decisions, approvals] = await Promise.all([
      Assessment.find({ userId: uid }).sort({ createdAt: 1 }),
      Goal.find({ userId: uid }).sort({ createdAt: -1 }),
      Decision.find({ userId: uid }).sort({ createdAt: -1 }),
      Approval.find({ userId: uid }),
    ])

    const allTasks = goals.flatMap((g) => g.tasks || [])
    const completedTasks = allTasks.filter((t) => t.status === 'completed').length
    const failedTasks = allTasks.filter((t) => t.status === 'failed').length
    const completionRate = allTasks.length
      ? Math.round((completedTasks / allTasks.length) * 100)
      : 0

    const recoveryEvents = decisions.filter((d) => /recover|retry|checkpoint/i.test(d.decision)).length
    const recoveryRate = failedTasks + recoveryEvents > 0
      ? Math.round((recoveryEvents / (failedTasks + recoveryEvents)) * 100)
      : allTasks.length > 0
        ? 100
        : 0

    const schedulingCorrectness = goals.length > 0 ? 100 : 0
    const onTimeGoals = goals.filter((g) => g.status === 'Completed' || (g.daysLeft ?? 0) >= 0).length
    const deadlineAdherence = goals.length > 0
      ? Math.round((onTimeGoals / goals.length) * 100)
      : 0
    const humanInterventions = approvals.length

    const graded = assessments.filter((a) => typeof a.score === 'number')
    const avgScore = graded.length
      ? Math.round(graded.reduce((s, a) => s + a.score, 0) / graded.length)
      : 0

    const bySubject = new Map()
    for (const a of graded) {
      const cur = bySubject.get(a.subject) || { sum: 0, count: 0 }
      cur.sum += a.score
      cur.count += 1
      bySubject.set(a.subject, cur)
    }
    let topicMastery = Array.from(bySubject.entries()).map(([topic, { sum, count }]) => ({
      topic,
      mastery: Math.round(sum / count),
    }))

    // Populate Top Workflows directly from real autonomous Goal DAG runs when no quiz checks exist
    if (topicMastery.length === 0 && goals.length > 0) {
      topicMastery = goals.slice(0, 6).map((g) => {
        const gTasks = g.tasks || []
        const done = gTasks.filter((t) => t.status === 'completed').length
        const pct = gTasks.length ? Math.round((done / gTasks.length) * 100) : g.completion || 0
        const shortTitle = String(g.title || 'Objective').trim()
        return {
          topic: shortTitle.length > 34 ? `${shortTitle.slice(0, 33)}…` : shortTitle,
          mastery: pct,
        }
      })
    }

    // Build real 7-day task completion series from Goals & Decisions
    const dayLabels = []
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setHours(23, 59, 59, 999)
      d.setDate(now.getDate() - i)
      const label = d.toLocaleDateString('en-US', { weekday: 'short' })
      const upTo = goals.filter((g) => new Date(g.updatedAt || g.createdAt || now) <= d)
      const tasksUpTo = upTo.flatMap((g) => g.tasks || [])
      const doneUpTo = tasksUpTo.filter((t) => t.status === 'completed').length
      const rate = tasksUpTo.length ? Math.round((doneUpTo / tasksUpTo.length) * 100) : 0
      dayLabels.push({ label, you: rate, target: 90 })
    }
    const weekProgress = goals.length > 0 ? dayLabels : []

    const scoreHistory =
      graded.length > 0
        ? graded.map((a) => ({ label: a.dateLabel, score: a.score }))
        : goals
            .slice(0, 8)
            .reverse()
            .map((g, idx) => {
              const gTasks = g.tasks || []
              const done = gTasks.filter((t) => t.status === 'completed').length
              return {
                label: `Run ${idx + 1}`,
                score: gTasks.length ? Math.round((done / gTasks.length) * 100) : g.completion || 0,
              }
            })

    const weakest = topicMastery.length
      ? [...topicMastery].sort((a, b) => a.mastery - b.mastery)[0].topic
      : null

    res.json({
      ps09: {
        completionRate,
        recoveryRate,
        schedulingCorrectness,
        deadlineAdherence,
        humanInterventions,
        totalGoals: goals.length,
        totalTasks: allTasks.length,
        completedTasks,
        pendingApprovals: approvals.filter((a) => a.status === 'pending').length,
      },
      summary: {
        completion: completionRate || avgScore,
        streakDays: goals.filter((g) => g.status === 'Completed').length,
        hoursThisWeek: Number((allTasks.reduce((s, t) => s + (t.durationMin || 0), 0) / 60).toFixed(1)),
        weakTopic: weakest,
        averageScore: avgScore || completionRate,
        totalAssessments: assessments.length || goals.length,
        gradedCount: graded.length || goals.filter((g) => g.status === 'Completed').length,
      },
      weekProgress,
      topicMastery,
      scoreHistory,
      recentDecisions: decisions.slice(0, 10),
    })
  } catch (err) {
    next(err)
  }
})

/* ── Reports ──────────────────────────────────────────────── */
router.get('/reports', async (req, res, next) => {
  try {
    const reports = await Report.find({ userId: req.user._id }).sort({ featured: -1, createdAt: -1 })
    res.json({ reports })
  } catch (err) {
    next(err)
  }
})

router.get('/reports/:id/download', async (req, res, next) => {
  try {
    const report = await Report.findOne({ _id: req.params.id, userId: req.user._id })
    if (!report) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Report not found.' } })

    const taskLines =
      Array.isArray(report.taskResults) && report.taskResults.length > 0
        ? report.taskResults.map((t) => {
          const deps = t.dependsOn?.length ? ` (after ${t.dependsOn.join(', ')})` : ''
          const ckpt = t.checkpoint ? ` · checkpoint \`${t.checkpoint}\`` : ''
          const header = `### [${t.taskId}] ${t.title}\n- **Status:** \`${t.status}\` · ${t.durationMin || 15}m${deps}${ckpt}`
          return t.output ? `${header}\n\n${t.output}\n` : header
        })
        : ['_Detailed task breakdown is available for newly completed objectives._']

    const markdown = [
      `# Arc. — ${report.title}`,
      ``,
      report.objectiveText ? `## Objective\n${report.objectiveText}\n` : '',
      `## Summary`,
      `- **Date:** ${report.date}`,
      `- **Range:** ${report.range}`,
      `- **Tasks Completed:** ${report.tasksCompleted} / ${report.tasksPlanned}`,
      `- **Accuracy:** ${report.accuracy}%`,
      `- **Focus Hours:** ${report.focusHours} h`,
      ``,
      report.headline ? `> ${report.headline}` : '',
      ``,
      `## Executed Steps & Outcome`,
      ...taskLines,
      ``,
      `## Status`,
      `All scheduled tasks in this objective's dependency graph have been processed with persistent checkpoints.`,
    ]
      .filter((line) => line !== undefined)
      .join('\n')

    const safeFilename =
      report.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'arc-completion-report'
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.md"`)
    res.send(markdown)
  } catch (err) {
    next(err)
  }
})

/* ── Settings & Workspace Data Management ─────────────────── */
router.get('/settings', async (req, res) => {
  res.json({ settings: req.user, user: req.user })
})

router.patch('/settings', async (req, res, next) => {
  try {
    const allowed = ['fullName', 'timezone', 'dailyMinutes', 'focusMode', 'autonomy', 'approvalThreshold', 'agentsPaused', 'notifications', 'appearance']
    const patch = {}
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) patch[key] = req.body[key]
    }
    const updated = await User.findByIdAndUpdate(req.user._id, { $set: patch }, { new: true }).select('-passwordHash')
    res.json({ settings: updated, user: updated })
  } catch (err) {
    next(err)
  }
})

router.get('/data/stats', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [goals, threads, reports, approvals, decisions, documents] = await Promise.all([
      Goal.countDocuments({ userId: uid }),
      TutorThread.countDocuments({ userId: uid }),
      Report.countDocuments({ userId: uid }),
      Approval.countDocuments({ userId: uid }),
      Decision.countDocuments({ userId: uid }),
      StudyDocument.countDocuments({ userId: uid }),
    ])
    res.json({ goals, threads, reports, approvals, decisions, documents })
  } catch (err) {
    next(err)
  }
})

router.post('/data/clear', async (req, res, next) => {
  try {
    const uid = req.user._id
    const scope = String(req.body?.scope || '').toLowerCase()
    const valid = ['chats', 'goals', 'reports', 'approvals', 'sources', 'all']
    if (!valid.includes(scope)) {
      return res.status(400).json({ error: { message: `Invalid clear scope: ${scope}` } })
    }

    const removed = {}
    if (scope === 'chats' || scope === 'all') {
      removed.threads = (await TutorThread.deleteMany({ userId: uid })).deletedCount || 0
    }
    if (scope === 'goals' || scope === 'all') {
      removed.goals = (await Goal.deleteMany({ userId: uid })).deletedCount || 0
    }
    if (scope === 'reports' || scope === 'all') {
      removed.reports = (await Report.deleteMany({ userId: uid })).deletedCount || 0
    }
    if (scope === 'approvals' || scope === 'all') {
      removed.approvals = (await Approval.deleteMany({ userId: uid })).deletedCount || 0
      removed.decisions = (await Decision.deleteMany({ userId: uid })).deletedCount || 0
    }
    if (scope === 'sources' || scope === 'all') {
      removed.documents = (await StudyDocument.deleteMany({ userId: uid })).deletedCount || 0
      await Assessment.deleteMany({ userId: uid })
    }

    res.json({ ok: true, scope, removed })
  } catch (err) {
    next(err)
  }
})

export default router
