import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchWebContext } from './webSearch.js'
import { tracePython } from './tracer.js'
import { classifyFileKind, readRichFile } from './fileReader.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const WORKSPACE_ROOT = path.resolve(__dirname, '../../workspace')
fs.mkdirSync(WORKSPACE_ROOT, { recursive: true })

function resolveUserFolder(name) {
  const home = os.homedir()
  const candidates = [
    path.join(home, name),
    path.join(home, 'OneDrive', name),
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  return candidates[0]
}

export const ALLOWED_ROOTS = {
  workspace: { key: 'workspace', label: 'Arc Workspace', path: WORKSPACE_ROOT, maxDepth: 4 },
  downloads: { key: 'downloads', label: 'Downloads', path: resolveUserFolder('Downloads'), maxDepth: 1 },
  documents: { key: 'documents', label: 'Documents', path: resolveUserFolder('Documents'), maxDepth: 1 },
  desktop: { key: 'desktop', label: 'Desktop', path: resolveUserFolder('Desktop'), maxDepth: 1 },
  pictures: { key: 'pictures', label: 'Pictures', path: resolveUserFolder('Pictures'), maxDepth: 1 },
  videos: { key: 'videos', label: 'Videos', path: resolveUserFolder('Videos'), maxDepth: 1 },
  music: { key: 'music', label: 'Music', path: resolveUserFolder('Music'), maxDepth: 1 },
}

const SKIP_NAMES = new Set(['node_modules', '.git', 'desktop.ini', 'Thumbs.db', '$RECYCLE.BIN', 'System Volume Information'])
const BINARY_EXTS = new Set([
  '.pdf', '.zip', '.rar', '.7z', '.tar', '.gz',
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.ico',
  '.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav',
  '.exe', '.msi', '.dll', '.bin', '.iso',
  '.docx', '.xlsx', '.pptx', '.doc', '.xls', '.ppt',
])

export function getRootInfo(rootKey = 'workspace') {
  const key = String(rootKey || 'workspace').toLowerCase()
  const info = ALLOWED_ROOTS[key]
  if (!info) {
    throw new Error(`Folder "${rootKey}" is not in Arc's allowed roots (${Object.keys(ALLOWED_ROOTS).join(', ')}).`)
  }
  return info
}

export function listAllowedRoots() {
  return Object.values(ALLOWED_ROOTS).map((r) => ({
    key: r.key,
    label: r.label,
    path: r.path,
    exists: fs.existsSync(r.path),
  }))
}

/**
 * Resolves a relative path strictly inside an allowed Arc root.
 * Blocks path traversal (../), absolute paths, and sensitive files like .env.
 */
export function resolveSafePath(relPath = '', rootKey = 'workspace') {
  const { path: rootDir } = getRootInfo(rootKey)
  const cleaned = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '')
  const resolved = path.resolve(rootDir, cleaned)
  const normRoot = path.resolve(rootDir)
  if (resolved !== normRoot && !resolved.startsWith(normRoot + path.sep)) {
    throw new Error('Access denied: path escapes the allowed folder.')
  }
  const base = path.basename(resolved).toLowerCase()
  if (base.startsWith('.env') || base === 'id_rsa' || base === 'id_ed25519' || base.endsWith('.pem')) {
    throw new Error('Access denied: sensitive credential files are protected.')
  }
  return resolved
}

export function slugify(str = '') {
  return (
    String(str)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44) || 'run'
  )
}

export function listWorkspaceFiles(subdir = '', rootKey = 'workspace', options = {}) {
  const info = getRootInfo(rootKey)
  const maxDepth = Number.isFinite(options.maxDepth) ? options.maxDepth : info.maxDepth
  const limit = Number.isFinite(options.limit) ? options.limit : 120
  const includeDirs = options.includeDirs !== false
  const dir = resolveSafePath(subdir, info.key)
  if (!fs.existsSync(dir)) {
    return options.withStats
      ? { files: [], totalCount: 0, folderCount: 0, fileCount: 0, truncated: false }
      : []
  }
  const out = []

  function walk(current, depth) {
    let entries = []
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || SKIP_NAMES.has(entry.name)) continue
      const full = path.join(current, entry.name)
      const rel = path.relative(info.path, full).replace(/\\/g, '/')
      let stat
      try {
        stat = fs.statSync(full)
      } catch {
        continue
      }
      if (entry.isDirectory()) {
        if (depth < maxDepth) {
          walk(full, depth + 1)
        } else if (includeDirs) {
          out.push({
            path: rel,
            name: entry.name,
            size: 0,
            isDir: true,
            kind: 'folder',
            root: info.key,
            updatedAt: stat.mtime.toISOString(),
          })
        }
      } else {
        out.push({
          path: rel,
          name: entry.name,
          size: stat.size,
          isDir: false,
          kind: classifyFileKind(full),
          root: info.key,
          updatedAt: stat.mtime.toISOString(),
        })
      }
    }
  }

  walk(dir, 1)
  const sorted = out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  return options.withStats
    ? {
        files: sorted.slice(0, limit),
        totalCount: sorted.length,
        folderCount: sorted.filter((f) => f.isDir).length,
        fileCount: sorted.filter((f) => !f.isDir).length,
        truncated: sorted.length > limit,
      }
    : sorted.slice(0, limit)
}

export async function readWorkspaceFileRich(relPath, rootKey = 'workspace') {
  const full = resolveSafePath(relPath, rootKey)
  if (!fs.existsSync(full)) {
    throw new Error(`File not found: ${relPath}`)
  }
  const stat = fs.statSync(full)
  if (stat.isDirectory()) {
    throw new Error(`"${relPath}" is a folder, not a file.`)
  }
  return readRichFile(full)
}

export function readWorkspaceFile(relPath, rootKey = 'workspace') {
  const full = resolveSafePath(relPath, rootKey)
  if (!fs.existsSync(full)) {
    throw new Error(`File not found: ${relPath}`)
  }
  const stat = fs.statSync(full)
  if (stat.isDirectory()) {
    throw new Error(`"${relPath}" is a folder, not a file.`)
  }
  const ext = path.extname(full).toLowerCase()
  if (BINARY_EXTS.has(ext)) {
    return `[Binary file: ${path.basename(full)} (${ext || 'unknown'}, ${Math.round(stat.size / 1024)} KB) — preview is supported for text, Markdown, JSON, CSV, and code files.]`
  }
  return fs.readFileSync(full, 'utf8').slice(0, 64000)
}

export function writeWorkspaceFile(relPath, content) {
  const full = resolveSafePath(relPath, 'workspace')
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, String(content ?? ''), 'utf8')
  const stat = fs.statSync(full)
  return {
    path: path.relative(WORKSPACE_ROOT, full).replace(/\\/g, '/'),
    root: 'workspace',
    size: stat.size,
  }
}

export function deleteWorkspaceFile(relPath, rootKey = 'workspace') {
  const full = resolveSafePath(relPath, rootKey)
  if (!fs.existsSync(full)) {
    throw new Error(`File not found: ${relPath}`)
  }
  fs.unlinkSync(full)
  return { deleted: true, path: relPath, root: rootKey }
}

export const TOOL_CATALOG = [
  {
    name: 'list_files',
    description: 'List real files & exact counts inside an allowed folder (workspace, downloads, documents, desktop, pictures, videos, music).',
    sensitive: false,
  },
  {
    name: 'read_file',
    description: 'Read text, code, JSON, CSV, PDF text, ZIP contents, and DOCX/XLSX/PPTX files from an allowed folder.',
    sensitive: false,
  },
  {
    name: 'write_file',
    description: 'Create or update a file inside the sandboxed Arc workspace.',
    sensitive: false,
  },
  {
    name: 'delete_file',
    description: 'Delete a file from an allowed folder (always requires Approval Gate).',
    sensitive: true,
  },
  {
    name: 'run_python',
    description: 'Execute a Python snippet inside the sandboxed live tracer.',
    sensitive: false,
  },
  {
    name: 'web_search',
    description: 'Search live Wikipedia & web snippets for up-to-date context.',
    sensitive: false,
  },
]

export async function executeSafeTool(tool, args = {}) {
  switch (tool) {
    case 'list_files': {
      const rootKey = args.root || 'workspace'
      const stats = listWorkspaceFiles(args.subdir || '', rootKey, { limit: 300, withStats: true })
      return { ok: true, root: rootKey, ...stats }
    }
    case 'read_file': {
      const rootKey = args.root || 'workspace'
      const rich = await readWorkspaceFileRich(args.path, rootKey)
      return { ok: true, root: rootKey, path: args.path, ...rich }
    }
    case 'write_file':
      return { ok: true, ...writeWorkspaceFile(args.path, args.content) }
    case 'run_python': {
      const r = await tracePython(String(args.code || ''), String(args.entryCall || ''))
      return { ok: r.ok, stdout: r.stdout, returnValue: r.returnValue, error: r.error, totalSteps: r.totalSteps }
    }
    case 'web_search': {
      const context = await fetchWebContext(String(args.query || ''))
      return { ok: true, context: context || 'No live web snippets matched.' }
    }
    default:
      throw new Error(`Unknown or restricted tool: ${tool}`)
  }
}
