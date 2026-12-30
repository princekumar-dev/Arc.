import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Check, Copy, Play, Terminal, Workflow, X } from 'lucide-react'
import { arcApi } from '../lib/api'
import { WhiteboardRunner, type TraceResult } from './WhiteboardRunner'
import { highlightLine } from './SyntaxCode'

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' }
  | { type: 'ol'; items: { num: number; text: string }[] }
  | { type: 'ul'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'paragraph'; text: string }

function splitTableRow(rowStr: string): string[] {
  return rowStr
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
}

function isSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c.trim()))
}

function tryParseInlineTable(line: string): { headers: string[]; rows: string[][] } | null {
  const trimmed = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  if (!/\|\s*\|/.test(trimmed)) return null
  const segments = trimmed
    .split(/\|\s+\|/)
    .map((s) => s.trim().replace(/^\|/, '').replace(/\|$/, '').trim())
    .filter(Boolean)
  if (segments.length < 3) return null
  const parsed = segments.map((s) => s.split('|').map((c) => c.trim()))
  if (!isSeparatorRow(parsed[1])) return null
  return {
    headers: parsed[0],
    rows: parsed.slice(2).filter((r) => r.some((c) => c.length > 0)),
  }
}

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    const fence = line.trim().match(/^```(\w*)/)
    if (fence) {
      const lang = fence[1] || 'code'
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++ // skip closing fence
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    // Blank line
    if (!line.trim()) {
      i++
      continue
    }

    // Horizontal rule
    if (/^-{3,}$/.test(line.trim()) || /^\*{3,}$/.test(line.trim())) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // Collapsed single-line Markdown table: "| A | B | | :--- | :--- | | 1 | 2 |"
    const inlineTable = tryParseInlineTable(line)
    if (inlineTable) {
      blocks.push({ type: 'table', ...inlineTable })
      i++
      continue
    }

    // Multi-line Markdown table
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().startsWith('|') &&
      isSeparatorRow(splitTableRow(lines[i + 1]))
    ) {
      const headers = splitTableRow(line)
      i += 2 // skip header and separator
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitTableRow(lines[i])
        if (cells.some((c) => c.length > 0)) rows.push(cells)
        i++
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    // Heading
    const heading = line.trim().match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() })
      i++
      continue
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push({ type: 'quote', text: quoteLines.join(' ') })
      continue
    }

    // Ordered list (preserves actual markdown numbers even when split by sub-bullets)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: { num: number; text: string }[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*(\d+)\.\s+(.*)$/)
        items.push({ num: m ? Number(m[1]) : items.length + 1, text: m ? m[2].trim() : lines[i].trim() })
        i++
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, '').trim())
        i++
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    // Paragraph (gather until blank or next structural line)
    const paraLines: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('|') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim())
      i++
    }
    if (paraLines.length) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') })
    }
  }

  return blocks
}

function readBraced(str: string, start: number): { content: string; end: number } | null {
  if (str[start] !== '{') return null
  let depth = 0
  for (let i = start; i < str.length; i++) {
    if (str[i] === '{') depth++
    else if (str[i] === '}') {
      depth--
      if (depth === 0) {
        return { content: str.slice(start + 1, i), end: i + 1 }
      }
    }
  }
  return null
}

function renderMathNodes(raw: string, keyPrefix = 'm'): ReactNode[] {
  const cleaned = raw
    .replace(/\\displaystyle\s*/g, '')
    .replace(/\\[,;!]\s*/g, ' ')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\infty/g, '∞')
    .replace(/\\to|\\rightarrow/g, '→')
    .replace(/\\left|\\right/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()

  const out: ReactNode[] = []
  let buf = ''
  let i = 0
  let k = 0

  const flush = () => {
    if (buf) {
      out.push(buf)
      buf = ''
    }
  }

  while (i < cleaned.length) {
    // \int_{lower}^{upper} or \int
    if (cleaned.startsWith('\\int', i)) {
      flush()
      const id = `${keyPrefix}-${k++}`
      let pos = i + 4
      let lower: string | null = null
      let upper: string | null = null
      while (pos < cleaned.length) {
        while (cleaned[pos] === ' ') pos++
        if (cleaned[pos] === '_' && lower === null) {
          const g = readBraced(cleaned, pos + 1)
          if (g) {
            lower = g.content
            pos = g.end
            continue
          } else if (cleaned[pos + 1]) {
            lower = cleaned[pos + 1]
            pos += 2
            continue
          }
        }
        if (cleaned[pos] === '^' && upper === null) {
          const g = readBraced(cleaned, pos + 1)
          if (g) {
            upper = g.content
            pos = g.end
            continue
          } else if (cleaned[pos + 1]) {
            upper = cleaned[pos + 1]
            pos += 2
            continue
          }
        }
        break
      }
      if (lower !== null || upper !== null) {
        out.push(
          <span
            key={id}
            className="mx-1.5 inline-flex flex-col items-center justify-center align-middle leading-none"
          >
            <span className="mb-[3px] pl-2.5 text-[0.66em] font-medium leading-none">
              {upper !== null ? renderMathNodes(upper, `${id}u`) : '\u00A0'}
            </span>
            <span className="text-[1.7em] font-light leading-[0.88]">∫</span>
            <span className="mt-[3px] pr-2.5 text-[0.66em] font-medium leading-none">
              {lower !== null ? renderMathNodes(lower, `${id}l`) : '\u00A0'}
            </span>
          </span>,
        )
      } else {
        out.push(
          <span key={id} className="mx-0.5 inline-block align-middle text-[1.35em] font-light leading-none">
            ∫
          </span>,
        )
      }
      i = pos
      continue
    }

    // \frac{num}{den} with balanced nested braces
    if (cleaned.startsWith('\\frac', i)) {
      let pos = i + 5
      while (cleaned[pos] === ' ') pos++
      const num = readBraced(cleaned, pos)
      if (num) {
        let pos2 = num.end
        while (cleaned[pos2] === ' ') pos2++
        const den = readBraced(cleaned, pos2)
        if (den) {
          flush()
          const id = `${keyPrefix}-${k++}`
          out.push(
            <span key={id} className="mx-1 inline-flex flex-col items-center align-middle text-[0.9em] leading-tight">
              <span className="border-b border-current px-1.5 pb-[1px]">
                {renderMathNodes(num.content, `${id}n`)}
              </span>
              <span className="px-1.5 pt-[1px]">
                {renderMathNodes(den.content, `${id}d`)}
              </span>
            </span>,
          )
          i = den.end
          continue
        }
      }
    }

    // \sqrt{expr} with balanced braces
    if (cleaned.startsWith('\\sqrt', i)) {
      let pos = i + 5
      while (cleaned[pos] === ' ') pos++
      const g = readBraced(cleaned, pos)
      if (g) {
        flush()
        const id = `${keyPrefix}-${k++}`
        out.push(
          <span key={id} className="inline-flex items-center align-middle">
            <span className="mr-[1px] text-[1.1em]">√</span>
            <span className="border-t border-current px-0.5 leading-tight">
              {renderMathNodes(g.content, `${id}r`)}
            </span>
          </span>,
        )
        i = g.end
        continue
      }
    }

    // Superscript ^{...} or ^x
    if (cleaned[i] === '^') {
      const g = readBraced(cleaned, i + 1)
      if (g) {
        flush()
        out.push(
          <sup key={`${keyPrefix}-${k++}`} className="text-[0.72em] leading-none">
            {renderMathNodes(g.content, `${keyPrefix}s${k}`)}
          </sup>,
        )
        i = g.end
        continue
      }
      if (cleaned[i + 1]) {
        flush()
        out.push(
          <sup key={`${keyPrefix}-${k++}`} className="text-[0.72em] leading-none">
            {cleaned[i + 1]}
          </sup>,
        )
        i += 2
        continue
      }
    }

    // Subscript _{...} or _x
    if (cleaned[i] === '_') {
      const g = readBraced(cleaned, i + 1)
      if (g) {
        flush()
        out.push(
          <sub key={`${keyPrefix}-${k++}`} className="text-[0.72em] leading-none">
            {renderMathNodes(g.content, `${keyPrefix}b${k}`)}
          </sub>,
        )
        i = g.end
        continue
      }
      if (cleaned[i + 1]) {
        flush()
        out.push(
          <sub key={`${keyPrefix}-${k++}`} className="text-[0.72em] leading-none">
            {cleaned[i + 1]}
          </sub>,
        )
        i += 2
        continue
      }
    }

    buf += cleaned[i]
    i++
  }

  flush()
  return out
}

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  const re =
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong
          key={key++}
          className="rounded-[5px] bg-primary-soft/80 px-1.5 py-[1px] font-semibold text-primary-strong"
        >
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="num rounded-[5px] border border-line bg-surface-soft px-1.5 py-[1px] text-[0.88em] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (lm) {
        const [, label, href] = lm
        if (href === '#' || /download.*pdf/i.test(label)) {
          // Fake placeholder download link emitted by LLM — skip cleanly
        } else if (/^https?:\/\//i.test(href)) {
          parts.push(
            <a
              key={key++}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
            >
              {label}
            </a>,
          )
        } else {
          parts.push(label)
        }
      } else {
        parts.push(token)
      }
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      parts.push(
        <span
          key={key++}
          className="my-2 flex items-center justify-center rounded-xl border border-primary/20 bg-primary-soft/45 px-4 py-3 font-serif text-[17px] font-medium tracking-[0.01em] text-ink"
        >
          {renderMathNodes(token.slice(2, -2), `disp-${key}`)}
        </span>,
      )
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      parts.push(
        <span
          key={key++}
          className="inline-flex items-center rounded-[5px] border border-line bg-surface-soft px-1.5 py-[2px] align-middle font-serif text-[0.98em] font-medium text-ink"
        >
          {renderMathNodes(token.slice(2, -2), `inl-${key}`)}
        </span>,
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-ink">
          {token.slice(1, -1)}
        </em>,
      )
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts
}

function CodeBlockCard({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)
  const [running, setRunning] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [tracing, setTracing] = useState(false)
  const [trace, setTrace] = useState<TraceResult | null>(null)
  const [activeLine, setActiveLine] = useState<number | null>(null)
  const [output, setOutput] = useState<{ text: string; isError?: boolean; ms?: number } | null>(null)

  const lines = code.split('\n')
  const lineCount = lines.length
  const normalizedLang = lang.toLowerCase()
  const isPython = normalizedLang === 'python' || normalizedLang === 'py'
  const isRunnableJS = normalizedLang === 'js' || normalizedLang === 'javascript'

  const handleActiveLineChange = useCallback((line: number | null) => {
    setActiveLine(line)
  }, [])

  // Close modal with Escape
  useEffect(() => {
    if (!modalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false)
        setActiveLine(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modalOpen])

  function handleCopy() {
    navigator.clipboard?.writeText(code).catch(() => { })
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  function runJSLocal(entryCall = ''): TraceResult {
    const logs: string[] = []
    const fakeConsole = {
      log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
      warn: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
      error: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
    }
    try {
      const source = entryCall ? `${code}\nreturn (${entryCall});` : code
      // eslint-disable-next-line no-new-func
      const fn = new Function('console', source)
      const result = fn(fakeConsole)
      const stdout = logs.join('\n')
      const retVal = result !== undefined ? String(result) : null
      return {
        ok: true,
        lang: 'javascript',
        entryCall,
        steps: [
          {
            step: 1,
            event: 'call',
            line: 1,
            func: 'global',
            note: entryCall ? `Running ${entryCall}` : 'Executing JavaScript snippet',
            stack: [{ id: 'js-1', name: 'global', line: 1, isActive: true, locals: [] }],
            heap: [],
            memoryBytes: 0,
            stdout: '',
            changed: [],
          },
          {
            step: 2,
            event: 'return',
            line: lineCount,
            func: 'global',
            note: retVal !== null ? `Returned ${retVal}` : 'Completed execution',
            stack: [
              {
                id: 'js-1',
                name: 'global',
                line: lineCount,
                isActive: true,
                locals: [],
                ...(retVal !== null ? { returnValue: retVal } : {}),
              },
            ],
            heap: [],
            memoryBytes: 0,
            stdout: stdout || (retVal !== null ? `→ ${retVal}` : 'Executed (no console output).'),
            changed: [],
          },
        ],
        stdout,
        returnValue: retVal,
        totalSteps: 2,
      }
    } catch (err) {
      return {
        ok: false,
        lang: 'javascript',
        entryCall,
        steps: [],
        stdout: logs.join('\n'),
        error: err instanceof Error ? err.message : 'Execution error.',
        totalSteps: 0,
      }
    }
  }

  // Clean ChatGPT-style quick run -> ONLY shows compact Output tray
  async function handleQuickRun() {
    const start = performance.now()
    if (isPython) {
      setRunning(true)
      try {
        const res = (await arcApi.code.trace({ lang: 'python', code })) as TraceResult
        const ms = Math.round(performance.now() - start)
        if (!res.ok && res.error) {
          setOutput({ text: res.error, isError: true, ms })
        } else {
          const text =
            (res.stdout || '').trimEnd() ||
            (res.returnValue != null ? `→ ${res.returnValue}` : 'Executed successfully (no output).')
          setOutput({ text, isError: false, ms })
        }
        setTrace(res)
      } catch (err) {
        setOutput({
          text: err instanceof Error ? err.message : 'Could not reach the Arc runner backend.',
          isError: true,
        })
      } finally {
        setRunning(false)
      }
      return
    }

    if (isRunnableJS) {
      const res = runJSLocal('')
      const ms = Math.round(performance.now() - start)
      if (!res.ok && res.error) {
        setOutput({ text: res.error, isError: true, ms })
      } else {
        const text =
          (res.stdout || '').trimEnd() ||
          (res.returnValue != null ? `→ ${res.returnValue}` : 'Executed successfully (no output).')
        setOutput({ text, isError: false, ms })
      }
      setTrace(res)
      return
    }

    setOutput({
      text: `Live run supports Python and JavaScript (current block: ${normalizedLang.toUpperCase()}).`,
    })
  }

  // Open full spacious Whiteboard Modal & trace step-by-step
  async function runTrace(entryCall = '') {
    setModalOpen(true)
    if (isPython) {
      setTracing(true)
      try {
        const res = (await arcApi.code.trace({ lang: 'python', code, entryCall })) as TraceResult
        setTrace(res)
      } catch (err) {
        setTrace({
          ok: false,
          lang: 'python',
          entryCall,
          steps: [],
          stdout: '',
          error:
            err instanceof Error
              ? err.message
              : 'Could not reach the Arc tracer backend. Make sure the backend server is running.',
          totalSteps: 0,
        })
      } finally {
        setTracing(false)
      }
      return
    }

    if (isRunnableJS) {
      setTrace(runJSLocal(entryCall))
      return
    }

    setTrace({
      ok: false,
      lang: normalizedLang,
      entryCall,
      steps: [],
      stdout: '',
      error: `Whiteboard visualization supports Python and JavaScript (got ${normalizedLang.toUpperCase()}).`,
      totalSteps: 0,
    })
  }

  return (
    <>
      <div className="my-3.5 overflow-hidden rounded-xl border border-navy-line bg-navy shadow-[0_2px_10px_rgba(16,27,30,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-line bg-navy-soft/80 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <Terminal size={12.5} className="text-primary" aria-hidden="true" />
            <span className="num text-[10.5px] font-semibold uppercase tracking-[0.08em] text-on-navy">
              {lang || 'code'}
            </span>
            <span className="num text-[10px] text-on-navy-muted">
              · {lineCount} {lineCount === 1 ? 'line' : 'lines'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={running}
              onClick={handleQuickRun}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/35 bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary disabled:opacity-60"
            >
              <Play size={10.5} fill="currentColor" aria-hidden="true" />
              {running ? 'Running…' : 'Run'}
            </button>
            {isPython || isRunnableJS ? (
              <button
                type="button"
                onClick={() => runTrace('')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-navy-line bg-surface-elevated/80 px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Workflow size={11} aria-hidden="true" />
                Visualize
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-navy-line bg-surface-elevated/80 px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              {copied ? (
                <>
                  <Check size={11} strokeWidth={2.5} aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={11} aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        <pre
          className="overflow-x-auto px-4 py-3.5 text-[12.5px] leading-[1.68] text-on-navy"
          style={{
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontVariantLigatures: 'none',
          }}
        >
          <code>
            {lines.map((lineText, idx) => (
              <div key={idx} className="min-h-[1.35em]">
                {lineText ? highlightLine(lineText, normalizedLang, idx) : ' '}
              </div>
            ))}
          </code>
        </pre>

        {/* Clean, compact ChatGPT-style Output tray */}
        {output ? (
          <div
            className={`border-t border-navy-line px-4 py-2.5 ${output.isError ? 'bg-danger-fill text-danger' : 'bg-navy-deep/40 text-on-navy'
              }`}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="num inline-flex items-center gap-1.5 rounded-full border border-navy-line bg-surface-elevated/60 px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-on-navy-muted">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${output.isError ? 'bg-danger' : 'bg-ok'}`}
                  aria-hidden="true"
                />
                {output.isError ? 'Error' : 'Output'}
              </span>
              <div className="flex items-center gap-1.5">
                {output.ms !== undefined ? (
                  <span className="num rounded-full border border-navy-line bg-surface-elevated/60 px-2 py-0.5 text-[10px] font-medium text-on-navy-muted">
                    {output.ms >= 1000 ? `${(output.ms / 1000).toFixed(2)}s` : `${output.ms} ms`}
                  </span>
                ) : null}
                {(isPython || isRunnableJS) && !output.isError ? (
                  <button
                    type="button"
                    onClick={() => runTrace('')}
                    className="num inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-2.5 py-0.5 text-[10px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
                  >
                    <Workflow size={10} aria-hidden="true" />
                    Step through
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOutput(null)}
                  aria-label="Close output"
                  className="inline-flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border border-navy-line bg-surface-elevated/60 text-on-navy-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  <X size={11} />
                </button>
              </div>
            </div>
            <pre className="num max-h-[220px] overflow-auto whitespace-pre-wrap text-[12px] leading-relaxed">
              {output.text}
            </pre>
          </div>
        ) : null}
      </div>

      {/* Spacious Full-View Whiteboard Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-deep/65 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Execution Whiteboard"
          onClick={() => {
            setModalOpen(false)
            setActiveLine(null)
          }}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface-elevated px-5 py-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-primary/30 bg-primary-soft text-primary">
                  <Workflow size={16} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-editorial text-[20px] leading-tight text-ink">
                    Execution Whiteboard
                  </h3>
                  <p className="num text-[10.5px] uppercase tracking-[0.06em] text-muted">
                    {lang || 'code'} · {lineCount} {lineCount === 1 ? 'line' : 'lines'} · real-time memory &amp; stack trace
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false)
                  setActiveLine(null)
                }}
                aria-label="Close whiteboard modal"
                className="inline-flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            {/* Side-by-side layout: Code pane | Live Whiteboard */}
            <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(280px,38%)_1fr]">
              {/* Left: Numbered code with live executing line highlight */}
              <div className="border-b border-line bg-navy p-4 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:border-navy-line">
                <div className="mb-2 flex items-center justify-between">
                  <span className="num text-[9.5px] font-semibold uppercase tracking-[0.1em] text-on-navy-muted">
                    Source Code
                  </span>
                  {activeLine ? (
                    <span className="num rounded-full border border-primary/35 bg-primary-soft px-2 py-0.5 text-[9.5px] font-semibold text-primary">
                      Line {activeLine}
                    </span>
                  ) : null}
                </div>
                <div className="num overflow-x-auto rounded-xl border border-navy-line bg-navy-deep/35 py-2 text-[12.5px] leading-[1.7] text-on-navy">
                  {lines.map((lineText, idx) => {
                    const lineNo = idx + 1
                    const isCurrent = activeLine === lineNo
                    return (
                      <div
                        key={lineNo}
                        className={`flex items-start px-3 transition-colors duration-150 ${isCurrent
                          ? 'border-l-2 border-primary bg-primary-soft/75 font-medium text-ink'
                          : 'border-l-2 border-transparent'
                          }`}
                      >
                        <span
                          className={`mr-3 inline-block w-6 shrink-0 select-none text-right text-[10.5px] ${isCurrent ? 'font-bold text-primary' : 'text-on-navy-muted/60'
                            }`}
                        >
                          {isCurrent ? '▸' : lineNo}
                        </span>
                        <pre
                          className="m-0 whitespace-pre"
                          style={{
                            fontFamily:
                              "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
                            fontVariantLigatures: 'none',
                          }}
                        >
                          {lineText ? highlightLine(lineText, normalizedLang, `m${lineNo}`) : ' '}
                        </pre>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Right: Spacious Live Whiteboard */}
              <div className="min-w-0 lg:overflow-y-auto">
                <WhiteboardRunner
                  trace={trace}
                  loading={tracing}
                  hideClose
                  onActiveLineChange={handleActiveLineChange}
                  onRerun={(call) => runTrace(call)}
                  onClose={() => {
                    setModalOpen(false)
                    setActiveLine(null)
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function RichMessage({ content }: { content: string }) {
  const blocks = parseBlocks(content)

  return (
    <div className="space-y-3 text-[14.5px] leading-[1.7] text-ink">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          const isSub = block.level >= 4
          return (
            <h3
              key={idx}
              className={
                isSub
                  ? 'mt-4 text-[14.5px] font-semibold tracking-[-0.01em] text-ink'
                  : 'font-editorial mt-4 border-b border-line/70 pb-1.5 text-[19px] font-normal leading-snug text-ink'
              }
            >
              {renderInline(block.text)}
            </h3>
          )
        }

        if (block.type === 'hr') {
          return <hr key={idx} className="my-3 border-t border-line/80" />
        }

        if (block.type === 'code') {
          return <CodeBlockCard key={idx} lang={block.lang} code={block.code} />
        }

        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="my-3 overflow-x-auto rounded-control border border-line bg-surface-elevated shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <table className="w-full min-w-[320px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-surface-soft/80">
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className={`px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted ${
                          hIdx === block.headers.length - 1 && /size|date|count|time|status/i.test(h)
                            ? 'text-right'
                            : ''
                        }`}
                      >
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="transition-colors hover:bg-primary-soft/30">
                      {block.headers.map((h, cIdx) => {
                        const cell = row[cIdx] ?? ''
                        const isRight =
                          cIdx === block.headers.length - 1 && /size|date|count|time|status/i.test(h)
                        return (
                          <td
                            key={cIdx}
                            className={`px-3.5 py-2 align-top text-ink/95 ${
                              isRight ? 'num whitespace-nowrap text-right text-muted' : 'break-words'
                            }`}
                          >
                            {renderInline(cell)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              className="rounded-r-control border-l-[3px] border-primary bg-primary-soft/50 px-4 py-2.5 text-[14px] text-ink/90"
            >
              {renderInline(block.text)}
            </blockquote>
          )
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="space-y-2.5 pl-0.5">
              {block.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="num mt-0.5 inline-flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary-soft text-[11px] font-semibold text-primary">
                    {item.num}
                  </span>
                  <span className="min-w-0 flex-1">{renderInline(item.text)}</span>
                </li>
              ))}
            </ol>
          )
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="space-y-2 pl-1">
              {block.items.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span
                    className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">{renderInline(item)}</span>
                </li>
              ))}
            </ul>
          )
        }

        return <p key={idx}>{renderInline(block.text)}</p>
      })}
    </div>
  )
}
