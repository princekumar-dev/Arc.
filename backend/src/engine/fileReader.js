import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const TEXT_EXTS = new Set([
  '.md', '.markdown', '.txt', '.json', '.jsonl', '.csv', '.tsv',
  '.py', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.html', '.htm', '.css', '.scss', '.svg',
  '.xml', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf',
  '.sql', '.sh', '.ps1', '.bat', '.cmd',
  '.java', '.c', '.h', '.cpp', '.hpp', '.cs', '.go', '.rs', '.rb', '.php', '.kt', '.swift',
  '.log', '.gitignore', '.editorconfig',
])

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.ico', '.tif', '.tiff'])
const MEDIA_EXTS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav', '.m4a', '.ogg', '.flac'])
const OFFICE_EXTS = new Set(['.docx', '.xlsx', '.pptx'])

export function classifyFileKind(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.pdf') return 'pdf'
  if (ext === '.zip') return 'zip'
  if (OFFICE_EXTS.has(ext)) return 'office'
  if (TEXT_EXTS.has(ext)) return 'text'
  if (IMAGE_EXTS.has(ext)) return 'image'
  if (MEDIA_EXTS.has(ext)) return 'media'
  return 'binary'
}

function runPythonReader(script, filePath, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    execFile(
      'python',
      ['-c', script, filePath],
      { timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message || 'Reader failed').trim()))
        resolve(stdout.trim())
      },
    )
  })
}

const PDF_SCRIPT = `
import sys, json
p = sys.argv[1]
try:
    import pymupdf
    doc = pymupdf.open(p)
    pages = len(doc)
    chunks = []
    for i in range(min(pages, 18)):
        t = doc[i].get_text("text").strip()
        if t:
            chunks.append(f"--- Page {i+1}/{pages} ---\\n{t}")
    text = "\\n\\n".join(chunks)[:18000]
    print(json.dumps({"ok": True, "pages": pages, "content": text or "(No embedded text found — this PDF may be scanned images.)"}))
except Exception:
    try:
        from pypdf import PdfReader
        r = PdfReader(p)
        pages = len(r.pages)
        chunks = []
        for i in range(min(pages, 18)):
            t = (r.pages[i].extract_text() or "").strip()
            if t:
                chunks.append(f"--- Page {i+1}/{pages} ---\\n{t}")
        text = "\\n\\n".join(chunks)[:18000]
        print(json.dumps({"ok": True, "pages": pages, "content": text or "(No embedded text found — this PDF may be scanned images.)"}))
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e)}))
`

const ZIP_SCRIPT = `
import sys, json, zipfile
p = sys.argv[1]
try:
    with zipfile.ZipFile(p, 'r') as z:
        infos = z.infolist()
        total = len(infos)
        total_size = sum(i.file_size for i in infos)
        lines = [f"ZIP Archive — {total} entries ({total_size/1024:.1f} KB uncompressed)"]
        for info in infos[:80]:
            kind = "[DIR]" if info.is_dir() else f"{info.file_size/1024:.1f} KB"
            lines.append(f"- {info.filename} ({kind})")
        if total > 80:
            lines.append(f"... and {total - 80} more entries")
        print(json.dumps({"ok": True, "entries": total, "content": "\\n".join(lines)}))
except Exception as e:
    print(json.dumps({"ok": False, "error": str(e)}))
`

const OFFICE_SCRIPT = `
import sys, json, zipfile, xml.etree.ElementTree as ET
p = sys.argv[1]
ext = p.lower().rsplit('.', 1)[-1]
try:
    with zipfile.ZipFile(p, 'r') as z:
        texts = []
        if ext == 'docx' and 'word/document.xml' in z.namelist():
            root = ET.fromstring(z.read('word/document.xml'))
            texts = [el.text for el in root.iter() if el.text and el.tag.endswith('}t')]
        elif ext == 'pptx':
            slides = sorted(n for n in z.namelist() if n.startswith('ppt/slides/slide') and n.endswith('.xml'))
            for s in slides[:20]:
                root = ET.fromstring(z.read(s))
                t = ' '.join(el.text for el in root.iter() if el.text and el.tag.endswith('}t'))
                if t.strip():
                    texts.append(f"[{s.split('/')[-1]}] {t.strip()}")
        elif ext == 'xlsx':
            if 'xl/sharedStrings.xml' in z.namelist():
                root = ET.fromstring(z.read('xl/sharedStrings.xml'))
                texts = [el.text for el in root.iter() if el.text and el.tag.endswith('}t')][:200]
        content = (' '.join(texts) if ext == 'docx' else '\\n'.join(texts))[:14000]
        print(json.dumps({"ok": True, "content": content or "(No readable text extracted from Office file.)"}))
except Exception as e:
    print(json.dumps({"ok": False, "error": str(e)}))
`

/**
 * Reads any allowed file safely:
 * - Text/code/data: UTF-8 direct read
 * - PDF: real page-by-page text extraction (pymupdf / pypdf)
 * - ZIP: live archive entry listing (zipfile)
 * - DOCX/XLSX/PPTX: XML text extraction (zipfile + ElementTree)
 * - Image/Media/Other: honest structured metadata
 */
export async function readRichFile(fullPath) {
  const stat = fs.statSync(fullPath)
  const name = path.basename(fullPath)
  const ext = path.extname(fullPath).toLowerCase()
  const kind = classifyFileKind(fullPath)
  const sizeLabel =
    stat.size < 1024
      ? `${stat.size} B`
      : stat.size < 1048576
        ? `${(stat.size / 1024).toFixed(1)} KB`
        : `${(stat.size / 1048576).toFixed(2)} MB`

  if (kind === 'text') {
    return {
      kind,
      size: stat.size,
      content: fs.readFileSync(fullPath, 'utf8').slice(0, 64000),
    }
  }

  if (kind === 'pdf') {
    try {
      const raw = await runPythonReader(PDF_SCRIPT, fullPath, 8000)
      const parsed = JSON.parse(raw)
      if (parsed.ok) {
        return {
          kind,
          size: stat.size,
          pages: parsed.pages,
          content: `[PDF: ${name} · ${parsed.pages} page${parsed.pages === 1 ? '' : 's'} · ${sizeLabel}]\n\n${parsed.content}`,
        }
      }
    } catch {
      // fall through to metadata
    }
    return {
      kind,
      size: stat.size,
      content: `[PDF file: ${name} (${sizeLabel}) — could not extract text automatically.]`,
    }
  }

  if (kind === 'zip') {
    try {
      const raw = await runPythonReader(ZIP_SCRIPT, fullPath, 6000)
      const parsed = JSON.parse(raw)
      if (parsed.ok) {
        return {
          kind,
          size: stat.size,
          entries: parsed.entries,
          content: parsed.content,
        }
      }
    } catch {
      // fall through
    }
    return {
      kind,
      size: stat.size,
      content: `[ZIP archive: ${name} (${sizeLabel}) — archive contents could not be listed.]`,
    }
  }

  if (kind === 'office') {
    try {
      const raw = await runPythonReader(OFFICE_SCRIPT, fullPath, 6000)
      const parsed = JSON.parse(raw)
      if (parsed.ok) {
        return {
          kind,
          size: stat.size,
          content: `[Office Document: ${name} · ${sizeLabel}]\n\n${parsed.content}`,
        }
      }
    } catch {
      // fall through
    }
    return {
      kind,
      size: stat.size,
      content: `[Office file: ${name} (${sizeLabel}) — could not extract text.]`,
    }
  }

  return {
    kind,
    size: stat.size,
    content: `[${kind.toUpperCase()} file: ${name} · ${ext || 'file'} · ${sizeLabel} · modified ${stat.mtime.toLocaleString()}]`,
  }
}
