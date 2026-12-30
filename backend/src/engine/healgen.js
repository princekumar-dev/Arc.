/**
 * HealGen (lightweight CPU-only self-healing inference engine for Arc.)
 *
 * Implements the draft-first factual verification pipeline:
 * 1. Claim extraction (splits assistant draft into discrete factual claims)
 * 2. Evidence-sufficiency scoring & claim-evidence graph matching
 * 3. Risk estimation (flags unsupported claims containing numbers, filenames, or assertions)
 * 4. Localized repair pass (invoked ONLY when real evidence exists and a claim is flagged)
 *
 * Inspired by https://github.com/princekumar-dev/HealGen
 */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our',
  'out', 'has', 'have', 'been', 'from', 'that', 'this', 'they', 'them', 'then', 'than', 'with',
  'will', 'your', 'into', 'more', 'some', 'such', 'only', 'also', 'very', 'just', 'like', 'about',
  'over', 'each', 'make', 'made', 'when', 'what', 'where', 'which', 'while', 'were', 'would', 'could',
  'should', 'their', 'there', 'these', 'those', 'being', 'after', 'before', 'between', 'through',
  'under', 'again', 'further', 'here', 'both', 'does', 'doing', 'most', 'other', 'same', 'well',
  'file', 'files', 'folder', 'folders', 'listed', 'found', 'shows', 'based', 'above', 'below',
])

const NEGATIVE_CLAIM_RE = /\b(no file|don't see|do not see|unable to|cannot find|not found|doesn't exist|does not exist|0 files|none found|nothing related)\b/i
const FILE_EXT_RE = /[a-z0-9_\-.]+\.(?:pdf|pptx?|docx?|xlsx?|csv|json|md|txt|py|js|ts|tsx|zip|png|jpe?g|mp4)\b/gi
const NUMBER_RE = /\b\d+(?:\.\d+)?\b/g

function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[`*_#>\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenizeContent(str = '') {
  return normalizeText(str)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
}

/**
 * Extracts up to 14 factual sentences / bullet claims from a Markdown draft.
 * Skips code blocks, table separator rows, headings, and conversational filler.
 */
export function extractFactualClaims(markdown = '') {
  const withoutCode = String(markdown || '').replace(/```[\s\S]*?```/g, ' ')
  const lines = withoutCode
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => {
      if (!l) return false
      if (/^#{1,6}\s/.test(l)) return false
      if (/^-{3,}$|^\*{3,}$/.test(l)) return false
      if (/^\|[\s:|\-]+\|$/.test(l)) return false
      if (/^\|/.test(l)) return false // skip raw table rows from claim splitting
      return true
    })

  const rawText = lines.map((l) => l.replace(/^[-*•]\s+/, '').replace(/^\d+\.\s+/, '')).join(' ')
  const candidates = rawText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 24 && s.length <= 280)
    .filter((s) => !/^(let me know|feel free|if you'd like|hope this helps|sure|certainly)/i.test(s))

  return candidates.slice(0, 14)
}

function isHighRiskClaim(claim) {
  if (NEGATIVE_CLAIM_RE.test(claim)) return true
  if (FILE_EXT_RE.test(claim)) return true
  FILE_EXT_RE.lastIndex = 0
  const nums = claim.match(NUMBER_RE)
  if (nums && nums.length > 0) return true
  return false
}

/**
 * Builds the claim-evidence graph against retrieved local & web evidence chunks.
 * @param {string} draft
 * @param {Array<{ id?: string, label: string, kind: string, text: string }>} evidenceChunks
 */
export function evaluateClaimGraph(draft, evidenceChunks = []) {
  const claims = extractFactualClaims(draft)
  const validEvidence = (Array.isArray(evidenceChunks) ? evidenceChunks : []).filter(
    (c) => c && typeof c.text === 'string' && c.text.trim().length > 20,
  )

  const prepped = validEvidence.map((c, idx) => {
    const norm = normalizeText(c.text)
    const tokens = new Set(tokenizeContent(c.text))
    return {
      id: c.id || `ev-${idx}`,
      label: c.label || c.kind || 'Context',
      kind: c.kind || 'context',
      norm,
      tokens,
      text: c.text,
    }
  })

  if (claims.length === 0) {
    const baseConf = prepped.length > 0 ? 80 : 52
    return {
      totalClaims: 0,
      supportedCount: 0,
      partialCount: 0,
      unsupportedCount: 0,
      sufficiency: prepped.length > 0 ? 82 : 35,
      confidence: baseConf,
      sources: prepped.map((e) => ({ label: e.label, kind: e.kind })).slice(0, 6),
      claims: [],
      flaggedClaims: [],
    }
  }

  let supportedCount = 0
  let partialCount = 0
  let unsupportedCount = 0
  let scoreSum = 0

  const evaluatedClaims = claims.map((text) => {
    const claimTokens = tokenizeContent(text)
    const uniqueTokens = Array.from(new Set(claimTokens))
    const claimNorm = normalizeText(text)
    const fileMentions = Array.from(claimNorm.matchAll(FILE_EXT_RE)).map((m) => m[0].toLowerCase())
    FILE_EXT_RE.lastIndex = 0
    const numMentions = (claimNorm.match(NUMBER_RE) || []).filter((n) => n.length >= 2)

    let bestScore = 0
    let bestSource = null

    for (const ev of prepped) {
      if (uniqueTokens.length === 0) continue
      let hit = 0
      for (const tok of uniqueTokens) {
        if (ev.tokens.has(tok)) hit++
      }
      let ratio = hit / uniqueTokens.length

      // Boost exact filename match in evidence
      if (fileMentions.length > 0) {
        const fileHits = fileMentions.filter((fn) => ev.norm.includes(fn)).length
        if (fileHits > 0) ratio = Math.min(1, ratio + 0.35 * (fileHits / fileMentions.length))
      }

      // Check numeric fidelity (exact number present in evidence)
      if (numMentions.length > 0) {
        const numHits = numMentions.filter((n) => ev.norm.includes(n)).length
        if (numHits > 0) ratio = Math.min(1, ratio + 0.15 * (numHits / numMentions.length))
        else if (ev.kind === 'folder_listing' || ev.kind === 'local_file') ratio = Math.max(0, ratio - 0.15)
      }

      if (ratio > bestScore) {
        bestScore = ratio
        bestSource = ev.label
      }
    }

    // Negative file claims against search matches are especially high risk!
    const hasSearchHits = prepped.some((e) => e.kind === 'search_hits')
    const hasBodyEvidence = prepped.some((e) => e.kind === 'local_file' || e.kind === 'web')
    const isContradictedNegative = NEGATIVE_CLAIM_RE.test(text) && hasSearchHits
    const highRisk = isHighRiskClaim(text) || isContradictedNegative

    let status = 'partial'
    if (isContradictedNegative) {
      status = 'unsupported'
      bestScore = Math.min(bestScore, 0.18)
    } else if (prepped.length === 0) {
      status = 'partial'
      bestScore = 0.55
    } else if (bestScore >= 0.45) {
      status = 'supported'
    } else if (bestScore >= 0.22) {
      status = 'partial'
    } else if (!hasBodyEvidence && !highRisk) {
      // Conceptual/explanatory sentence when only folder listings were retrieved
      status = 'partial'
      bestScore = 0.42
    } else {
      status = 'unsupported'
    }

    if (status === 'supported') supportedCount++
    else if (status === 'partial') partialCount++
    else unsupportedCount++

    scoreSum += status === 'supported' ? 1 : status === 'partial' ? 0.6 : 0.15

    return {
      text: (() => {
        const cleanClaim = text.replace(/\*\*/g, '').replace(/`/g, '').trim()
        return cleanClaim.length > 140 ? `${cleanClaim.slice(0, 137)}…` : cleanClaim
      })(),
      status,
      score: Math.round(bestScore * 100),
      sourceLabel: bestSource || null,
      highRisk: isHighRiskClaim(text) || isContradictedNegative,
      contradicted: isContradictedNegative,
    }
  })

  const sufficiency =
    prepped.length === 0
      ? 35
      : Math.min(100, Math.round(((supportedCount + partialCount * 0.5) / claims.length) * 100))

  const rawConf = Math.round((scoreSum / claims.length) * 100)
  const confidence = Math.max(20, Math.min(98, prepped.length === 0 ? Math.min(62, rawConf) : rawConf))

  const flaggedClaims = evaluatedClaims.filter(
    (c) => c.status === 'unsupported' && (c.highRisk || c.contradicted),
  )

  return {
    totalClaims: claims.length,
    supportedCount,
    partialCount,
    unsupportedCount,
    sufficiency,
    confidence,
    sources: prepped.map((e) => ({ label: e.label, kind: e.kind })).slice(0, 6),
    claims: evaluatedClaims.slice(0, 8),
    flaggedClaims,
  }
}

/**
 * Full HealGen Draft-First Self-Healing Inference:
 * - Scores the draft against retrieved real evidence chunks.
 * - Triggers ONE localized repair pass ONLY if real evidence exists AND at least one
 *   high-risk unsupported/contradicted claim is detected.
 * - Never degrades the reply: keeps the repaired draft only if it improves confidence.
 */
export async function verifyAndHeal({ prompt, draft, evidenceChunks = [], repairFn }) {
  const initial = evaluateClaimGraph(draft, evidenceChunks)
  const hasRealEvidence = Array.isArray(evidenceChunks) && evidenceChunks.length > 0
  const shouldRepair =
    typeof repairFn === 'function' &&
    hasRealEvidence &&
    initial.flaggedClaims.length > 0 &&
    (initial.flaggedClaims.some((c) => c.contradicted) || initial.confidence < 72)

  if (!shouldRepair) {
    return {
      text: draft,
      grounding: {
        engine: 'healgen-v1',
        confidence: initial.confidence,
        sufficiency: initial.sufficiency,
        supportedCount: initial.supportedCount,
        partialCount: initial.partialCount,
        unsupportedCount: initial.unsupportedCount,
        repairedCount: 0,
        wasRepaired: false,
        totalClaims: initial.totalClaims,
        sources: initial.sources,
        claims: initial.claims,
      },
    }
  }

  try {
    const flaggedList = initial.flaggedClaims
      .slice(0, 5)
      .map((c, idx) => `${idx + 1}. "${c.text}"${c.contradicted ? ' (contradicts real search matches!)' : ' (unsupported by retrieved evidence)'}`)
      .join('\n')

    const repairedText = await repairFn({ prompt, draft, flaggedList })
    if (repairedText && repairedText.trim().length > 20 && !/^\s*\{\s*"tool"/i.test(repairedText)) {
      const after = evaluateClaimGraph(repairedText, evidenceChunks)
      const repairedCount = Math.max(
        0,
        initial.unsupportedCount - after.unsupportedCount,
      )
      if (after.confidence >= initial.confidence || after.unsupportedCount < initial.unsupportedCount) {
        return {
          text: repairedText.trim(),
          grounding: {
            engine: 'healgen-v1',
            confidence: after.confidence,
            sufficiency: after.sufficiency,
            supportedCount: after.supportedCount,
            partialCount: after.partialCount,
            unsupportedCount: after.unsupportedCount,
            repairedCount: repairedCount || initial.flaggedClaims.length,
            wasRepaired: true,
            totalClaims: after.totalClaims,
            sources: after.sources,
            claims: after.claims,
          },
        }
      }
    }
  } catch {
    // Keep original draft safely if repair pass fails or times out
  }

  return {
    text: draft,
    grounding: {
      engine: 'healgen-v1',
      confidence: initial.confidence,
      sufficiency: initial.sufficiency,
      supportedCount: initial.supportedCount,
      partialCount: initial.partialCount,
      unsupportedCount: initial.unsupportedCount,
      repairedCount: 0,
      wasRepaired: false,
      totalClaims: initial.totalClaims,
      sources: initial.sources,
      claims: initial.claims,
    },
  }
}
