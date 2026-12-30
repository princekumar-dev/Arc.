/**
 * Styled editorial PDF export using clean print-ready vector typography.
 * Renders Markdown (headings, bold, italics, bullets, numbered lists, code blocks,
 * blockquotes, horizontal rules) into a publication-grade Arc. document and opens
 * the browser's Save as PDF / Print dialog.
 */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatInlineHtml(text: string): string {
  let s = escapeHtml(text)
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  s = s.replace(/`([^`]+)`/g, '<code class="inline">$1</code>')
  return s
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Fenced code block
    const fence = line.trim().match(/^```(\w*)/)
    if (fence) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++
      out.push(`<pre class="code"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
      continue
    }

    if (!line.trim()) {
      i++
      continue
    }

    if (/^-{3,}$/.test(line.trim()) || /^\*{3,}$/.test(line.trim())) {
      out.push('<hr />')
      i++
      continue
    }

    const h = line.trim().match(/^(#{1,4})\s+(.+)$/)
    if (h) {
      const lvl = Math.min(4, Math.max(2, h[1].length))
      out.push(`<h${lvl}>${formatInlineHtml(h[2].trim())}</h${lvl}>`)
      i++
      continue
    }

    if (line.trim().startsWith('>')) {
      const q: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        q.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      out.push(`<blockquote>${formatInlineHtml(q.join(' '))}</blockquote>`)
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      let startNum = 1
      const firstMatch = line.match(/^\s*(\d+)\.\s+/)
      if (firstMatch) startNum = Number(firstMatch[1])
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineHtml(lines[i].replace(/^\s*\d+\.\s+/, '').trim())}</li>`)
        i++
      }
      out.push(`<ol start="${startNum}">${items.join('')}</ol>`)
      continue
    }

    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(`<li>${formatInlineHtml(lines[i].replace(/^\s*[-*•]\s+/, '').trim())}</li>`)
        i++
      }
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim())
      i++
    }
    if (para.length) {
      out.push(`<p>${formatInlineHtml(para.join(' '))}</p>`)
    }
  }

  return out.join('\n')
}

export function exportStyledPdf(title: string, markdown: string, accentHex = '#0f6a6c') {
  const safeTitle = escapeHtml(title || 'Arc Document')
  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const bodyHtml = markdownToHtml(markdown)
  const wordCount = markdown.trim().split(/\s+/).filter(Boolean).length
  const readMins = Math.max(1, Math.round(wordCount / 200))

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  @page { size: A4; margin: 18mm 18mm 20mm 18mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #162226;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 10.5pt;
    line-height: 1.68;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .cover {
    border-top: 4px solid ${accentHex};
    padding: 18px 0 22px;
    margin-bottom: 22px;
    border-bottom: 1px solid #d9e2e2;
  }
  .eyebrow {
    font-family: 'JetBrains Mono', monospace;
    font-size: 8pt;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: ${accentHex};
    font-weight: 600;
    margin-bottom: 10px;
  }
  h1.doc-title {
    font-family: 'Newsreader', Georgia, serif;
    font-size: 28pt;
    font-weight: 500;
    line-height: 1.15;
    margin: 0 0 12px;
    color: #0e171a;
    letter-spacing: -0.02em;
  }
  .meta {
    display: flex;
    gap: 16px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 8pt;
    color: #5b6d72;
  }
  h2 {
    font-family: 'Newsreader', Georgia, serif;
    font-size: 16.5pt;
    font-weight: 500;
    color: #0e171a;
    margin: 24px 0 8px;
    padding-bottom: 5px;
    border-bottom: 1.5px solid color-mix(in srgb, ${accentHex} 28%, transparent);
    page-break-after: avoid;
  }
  h3 {
    font-family: 'Newsreader', Georgia, serif;
    font-size: 13pt;
    font-weight: 500;
    color: ${accentHex};
    margin: 18px 0 6px;
    page-break-after: avoid;
  }
  h4 {
    font-size: 10.5pt;
    font-weight: 700;
    color: #162226;
    margin: 14px 0 4px;
    page-break-after: avoid;
  }
  p {
    margin: 0 0 11px;
    text-align: left;
  }
  strong {
    color: #0d3f40;
    font-weight: 600;
  }
  ul, ol {
    margin: 6px 0 14px;
    padding-left: 20px;
  }
  li {
    margin-bottom: 6px;
  }
  blockquote {
    margin: 14px 0;
    padding: 10px 16px;
    border-left: 3px solid ${accentHex};
    background: #f2f7f7;
    border-radius: 0 8px 8px 0;
    font-style: italic;
    color: #2c3e42;
  }
  pre.code {
    margin: 12px 0 16px;
    padding: 12px 14px;
    background: #f4f7f7;
    border: 1px solid #d7e1e1;
    border-radius: 8px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 8.5pt;
    line-height: 1.55;
    white-space: pre-wrap;
    page-break-inside: avoid;
  }
  code.inline {
    font-family: 'JetBrains Mono', monospace;
    font-size: 8.8pt;
    background: #eef4f4;
    padding: 1px 5px;
    border-radius: 4px;
  }
  hr {
    border: none;
    border-top: 1px solid #dce5e5;
    margin: 20px 0;
  }
  .footer {
    margin-top: 32px;
    padding-top: 12px;
    border-top: 1px solid #dce5e5;
    display: flex;
    justify-content: space-between;
    font-family: 'JetBrains Mono', monospace;
    font-size: 7.5pt;
    color: #6d7f84;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 24px;
    background: #0f6a6c;
    color: #ffffff;
    font-size: 9.5pt;
  }
  .toolbar button {
    border: 1px solid rgba(255,255,255,0.35);
    background: #ffffff;
    color: #0f6a6c;
    font-weight: 600;
    font-size: 9pt;
    padding: 6px 16px;
    border-radius: 999px;
    cursor: pointer;
  }
  .sheet {
    max-width: 760px;
    margin: 0 auto;
    padding: 18px 28px 40px;
  }
  @media print {
    .toolbar { display: none !important; }
    .sheet { max-width: none; padding: 0; margin: 0; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <span><strong>Arc.</strong> Document Preview — choose <em>"Save as PDF"</em> in the print dialog</span>
    <button onclick="window.print()">Download / Print PDF</button>
  </div>
  <main class="sheet">
    <header class="cover">
      <div class="eyebrow">Arc. · Generated Document</div>
      <h1 class="doc-title">${safeTitle}</h1>
      <div class="meta">
        <span>${dateLabel}</span>
        <span>${wordCount.toLocaleString()} words</span>
        <span>~${readMins} min read</span>
      </div>
    </header>
    <article>${bodyHtml}</article>
    <footer class="footer">
      <span>Generated by Arc. Autonomous Console</span>
      <span>${dateLabel}</span>
    </footer>
  </main>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { try { window.print(); } catch (e) {} }, 450);
    });
  </script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=940,height=780')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}

export function exportMarkdownFile(title: string, markdown: string) {
  const slug = (title || 'arc-note')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'arc-note'
  const blob = new Blob([`# ${title || 'Arc Note'}\n\n${markdown}\n`], {
    type: 'text/markdown;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${slug}.md`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
