import type { ReactNode } from 'react'

const PY_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
  'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
])

const JS_KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'default', 'delete', 'else', 'export', 'extends', 'false', 'finally', 'for',
  'from', 'function', 'if', 'import', 'in', 'let', 'new', 'null', 'of',
  'return', 'static', 'switch', 'this', 'throw', 'true', 'try', 'typeof',
  'undefined', 'var', 'while', 'yield',
])

const PY_BUILTINS = new Set([
  'print', 'range', 'len', 'int', 'float', 'str', 'list', 'dict', 'set',
  'tuple', 'sum', 'min', 'max', 'abs', 'round', 'enumerate', 'zip', 'map',
  'filter', 'sorted', 'reversed', 'type', 'isinstance', 'open', 'input',
])

// Theme-harmonized syntax colors built from Arc's active CSS variables
// so every palette (all 6 themes, dark mode & ambient gradient drift) stays cohesive.
const TOKEN_CLASS = {
  keyword: 'font-semibold text-[var(--color-primary-strong)]',
  builtin: 'font-medium text-[color-mix(in_srgb,var(--color-primary)_55%,#2b63c9)]',
  func: 'font-medium text-[color-mix(in_srgb,var(--color-primary)_48%,#355ec4)]',
  string: 'text-[color-mix(in_srgb,var(--color-ok)_88%,var(--color-ink))]',
  number: 'font-medium text-[color-mix(in_srgb,#b85e24_78%,var(--color-primary))]',
  operator: 'font-semibold text-[color-mix(in_srgb,var(--color-primary)_78%,var(--color-ink))]',
  comment: 'italic text-on-navy-muted opacity-75',
  plain: 'text-on-navy',
} as const

export function highlightLine(line: string, lang: string, lineKey: string | number): ReactNode[] {
  const norm = lang.toLowerCase()
  const isPy = norm === 'python' || norm === 'py' || norm === ''
  const isJS = norm === 'js' || norm === 'javascript' || norm === 'ts' || norm === 'typescript'
  const keywords = isPy ? PY_KEYWORDS : isJS ? JS_KEYWORDS : PY_KEYWORDS

  const nodes: ReactNode[] = []
  let i = 0
  let k = 0

  while (i < line.length) {
    const ch = line[i]
    const rest = line.slice(i)

    // Comment (# for Python, // for JS)
    if ((isPy && ch === '#') || (isJS && rest.startsWith('//'))) {
      nodes.push(
        <span key={`${lineKey}-c${k++}`} className={TOKEN_CLASS.comment}>
          {rest}
        </span>,
      )
      break
    }

    // String literal ('...', "...", `...`)
    if (ch === '"' || ch === "'" || (isJS && ch === '`')) {
      const quote = ch
      let j = i + 1
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2
          continue
        }
        if (line[j] === quote) {
          j++
          break
        }
        j++
      }
      nodes.push(
        <span key={`${lineKey}-s${k++}`} className={TOKEN_CLASS.string}>
          {line.slice(i, j)}
        </span>,
      )
      i = j
      continue
    }

    // Number literal
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z_]/.test(line[i - 1]))) {
      let j = i + 1
      while (j < line.length && /[0-9._eE]/.test(line[j])) j++
      nodes.push(
        <span key={`${lineKey}-n${k++}`} className={TOKEN_CLASS.number}>
          {line.slice(i, j)}
        </span>,
      )
      i = j
      continue
    }

    // Identifier / keyword / function call
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i + 1
      while (j < line.length && /[a-zA-Z0-9_]/.test(line[j])) j++
      const word = line.slice(i, j)
      let look = j
      while (look < line.length && line[look] === ' ') look++
      const isCall = line[look] === '('

      let cls: string = TOKEN_CLASS.plain
      if (keywords.has(word)) cls = TOKEN_CLASS.keyword
      else if (isPy && PY_BUILTINS.has(word)) cls = TOKEN_CLASS.builtin
      else if (isCall) cls = TOKEN_CLASS.func

      nodes.push(
        <span key={`${lineKey}-w${k++}`} className={cls}>
          {word}
        </span>,
      )
      i = j
      continue
    }

    // Multi-char & single-char operators (keeps **, ==, !=, <=, >=, -> crystal clear)
    const opMatch = rest.match(/^(\*\*|\/\/|==|!=|<=|>=|->|=>|\+=|-=|\*=|\/=|[=+\-*/%<>:&|^~])/)
    if (opMatch) {
      nodes.push(
        <span key={`${lineKey}-o${k++}`} className={TOKEN_CLASS.operator}>
          {opMatch[0]}
        </span>,
      )
      i += opMatch[0].length
      continue
    }

    // Whitespace & punctuation
    nodes.push(ch)
    i++
  }

  return nodes
}
