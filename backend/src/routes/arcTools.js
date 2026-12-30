import { Router } from 'express'
import { resolveUser } from '../middleware/auth.js'
import { Approval, Decision, User } from '../models/index.js'
import { computeActionHash } from '../engine/dag.js'
import {
  ALLOWED_ROOTS,
  TOOL_CATALOG,
  WORKSPACE_ROOT,
  executeSafeTool,
  getRootInfo,
  listAllowedRoots,
  listWorkspaceFiles,
  readWorkspaceFile,
  readWorkspaceFileRich,
} from '../engine/tools.js'

const router = Router()
router.use(resolveUser)

const ALL_HOME_KEYS = ['downloads', 'documents', 'desktop', 'pictures', 'videos', 'music']
const READABLE_TEXT_EXT = /\.(md|txt|json|csv|py|js|ts|tsx|jsx|yml|yaml|toml|html|css|log)$/i

function getLocalAccess(user) {
  const la = user?.localAccess || {}
  return {
    status: la.status === 'granted' || la.status === 'denied' ? la.status : 'unset',
    autoLearn: la.autoLearn !== false,
    folders: {
      downloads: la.folders?.downloads !== false,
      documents: la.folders?.documents !== false,
      desktop: Boolean(la.folders?.desktop),
      pictures: Boolean(la.folders?.pictures),
      videos: Boolean(la.folders?.videos),
      music: Boolean(la.folders?.music),
    },
    consentAt: la.consentAt || null,
    lastLearnedAt: la.lastLearnedAt || null,
    learnedSummary: la.learnedSummary || '',
    learnedCount: Number(la.learnedCount || 0),
  }
}

function isRootPermitted(user, rootKey) {
  if (!rootKey || rootKey === 'workspace') return true
  const la = getLocalAccess(user)
  return la.status === 'granted' && Boolean(la.folders[rootKey])
}

export async function learnFromAllowedFolders(user) {
  const la = getLocalAccess(user)
  if (la.status !== 'granted') {
    throw new Error('Local file permission has not been granted yet.')
  }
  const enabledKeys = ALL_HOME_KEYS.filter((k) => la.folders[k])
  const summaryLines = []
  let totalIndexed = 0

  for (const key of enabledKeys) {
    const info = ALLOWED_ROOTS[key]
    if (!info) continue
    const stats = listWorkspaceFiles('', key, { limit: 500, withStats: true })
    const allItems = Array.isArray(stats?.files) ? stats.files : []
    const itemTotal = typeof stats?.totalCount === 'number' ? stats.totalCount : allItems.length
    totalIndexed += itemTotal
    const dirs = allItems.filter((f) => f.isDir).slice(0, 12)
    const files = allItems.filter((f) => !f.isDir).slice(0, 18)
    summaryLines.push(
      `## ${info.label} (${itemTotal} total items: ${stats?.folderCount ?? dirs.length} folders, ${stats?.fileCount ?? files.length} files)`,
    )
    if (dirs.length) {
      summaryLines.push(`Folders: ${dirs.map((d) => d.name).join(', ')}`)
    }
    if (files.length) {
      summaryLines.push(
        `Recent files: ${files
          .map((f) => `${f.name} (${f.size < 1024 ? `${f.size} B` : `${(f.size / 1024).toFixed(0)} KB`})`)
          .join(', ')}`,
      )
    }
    // Extract short readable previews from top text/Markdown/code files (max 3 per folder)
    let snippetCount = 0
    for (const f of files) {
      if (snippetCount >= 3 || !READABLE_TEXT_EXT.test(f.name)) continue
      try {
        const snippet = readWorkspaceFile(f.path, key).replace(/\s+/g, ' ').trim().slice(0, 260)
        if (snippet && !snippet.startsWith('[Binary file:')) {
          summaryLines.push(`- Note from ${f.name}: "${snippet}"`)
          snippetCount++
        }
      } catch {
        // skip unreadable file
      }
    }
  }

  const learnedSummary = summaryLines.join('\n').slice(0, 6000)
  const lastLearnedAt = new Date()
  await User.findByIdAndUpdate(user._id, {
    $set: {
      'localAccess.learnedSummary': learnedSummary,
      'localAccess.learnedCount': totalIndexed,
      'localAccess.lastLearnedAt': lastLearnedAt,
    },
  })
  return {
    learnedCount: totalIndexed,
    lastLearnedAt,
    learnedSummary,
    foldersScanned: enabledKeys,
  }
}

function nowTimeLabel() {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  })
}

router.get('/arc/privacy', (req, res) => {
  res.json({
    localAccess: getLocalAccess(req.user),
    roots: listAllowedRoots(),
  })
})

router.patch('/arc/privacy', async (req, res) => {
  try {
    const current = getLocalAccess(req.user)
    const { status, autoLearn, folders } = req.body || {}
    const nextStatus =
      status === 'granted' || status === 'denied' || status === 'unset'
        ? status
        : current.status
    const nextFolders = {
      downloads: typeof folders?.downloads === 'boolean' ? folders.downloads : current.folders.downloads,
      documents: typeof folders?.documents === 'boolean' ? folders.documents : current.folders.documents,
      desktop: typeof folders?.desktop === 'boolean' ? folders.desktop : current.folders.desktop,
      pictures: typeof folders?.pictures === 'boolean' ? folders.pictures : current.folders.pictures,
      videos: typeof folders?.videos === 'boolean' ? folders.videos : current.folders.videos,
      music: typeof folders?.music === 'boolean' ? folders.music : current.folders.music,
    }
    const nextAutoLearn = typeof autoLearn === 'boolean' ? autoLearn : current.autoLearn

    const patch = {
      'localAccess.status': nextStatus,
      'localAccess.autoLearn': nextAutoLearn,
      'localAccess.folders': nextFolders,
    }
    if (nextStatus === 'granted') {
      patch['localAccess.consentAt'] = current.consentAt || new Date()
    }
    if (nextStatus === 'denied') {
      patch['localAccess.learnedSummary'] = ''
      patch['localAccess.learnedCount'] = 0
      patch['localAccess.lastLearnedAt'] = null
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: patch },
      { new: true },
    ).select('-passwordHash')

    await Decision.create({
      userId: req.user._id,
      time: nowTimeLabel(),
      agent: 'Arc privacy',
      decision:
        nextStatus === 'granted'
          ? `Granted read-only access to laptop folders (${Object.entries(nextFolders).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'})`
          : nextStatus === 'denied'
            ? 'Revoked local laptop folder access — cleared learned index'
            : 'Updated local folder privacy preferences',
      state: 'auto',
    })

    let learnResult = null
    if (nextStatus === 'granted' && nextAutoLearn) {
      try {
        learnResult = await learnFromAllowedFolders(updated)
      } catch {
        learnResult = null
      }
    }

    const finalUser = learnResult ? await User.findById(req.user._id).select('-passwordHash') : updated
    res.json({
      localAccess: getLocalAccess(finalUser),
      learned: learnResult,
    })
  } catch (err) {
    res.status(400).json({ error: { message: err instanceof Error ? err.message : 'Could not update privacy settings.' } })
  }
})

router.post('/arc/privacy/learn', async (req, res) => {
  try {
    const result = await learnFromAllowedFolders(req.user)
    await Decision.create({
      userId: req.user._id,
      time: nowTimeLabel(),
      agent: 'Arc executor',
      decision: `Indexed ${result.learnedCount} items across allowed folders (${result.foldersScanned.join(', ')})`,
      state: 'auto',
    })
    res.json({ ok: true, ...result })
  } catch (err) {
    res.status(403).json({
      requiresPermission: true,
      error: { message: err instanceof Error ? err.message : 'Permission required.' },
    })
  }
})

router.post('/arc/privacy/clear', async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $set: {
      'localAccess.learnedSummary': '',
      'localAccess.learnedCount': 0,
      'localAccess.lastLearnedAt': null,
    },
  })
  await Decision.create({
    userId: req.user._id,
    time: nowTimeLabel(),
    agent: 'Arc privacy',
    decision: 'Cleared learned local file index',
    state: 'auto',
  })
  res.json({ ok: true })
})

router.get('/arc/tools', (req, res) => {
  res.json({
    workspaceRoot: WORKSPACE_ROOT,
    roots: listAllowedRoots(),
    localAccess: getLocalAccess(req.user),
    tools: TOOL_CATALOG,
  })
})

router.get('/arc/files', (req, res) => {
  try {
    const rootKey = typeof req.query.root === 'string' && req.query.root ? req.query.root : 'workspace'
    const subdir = typeof req.query.subdir === 'string' ? req.query.subdir : ''
    const info = getRootInfo(rootKey)
    if (!isRootPermitted(req.user, info.key)) {
      return res.status(403).json({
        requiresPermission: true,
        root: info.key,
        localAccess: getLocalAccess(req.user),
        roots: listAllowedRoots(),
        error: {
          message: `Permission required before Arc can read your ${info.label} folder.`,
        },
      })
    }
    const stats = listWorkspaceFiles(subdir, info.key, { limit: 300, withStats: true })
    res.json({
      root: info.key,
      rootPath: info.path,
      roots: listAllowedRoots(),
      localAccess: getLocalAccess(req.user),
      workspaceRoot: WORKSPACE_ROOT,
      files: stats.files,
      totalCount: stats.totalCount,
      folderCount: stats.folderCount,
      fileCount: stats.fileCount,
      truncated: stats.truncated,
    })
  } catch (err) {
    res.status(400).json({ error: { message: err instanceof Error ? err.message : 'Invalid path.' } })
  }
})

router.get('/arc/files/read', async (req, res) => {
  try {
    const rootKey = typeof req.query.root === 'string' && req.query.root ? req.query.root : 'workspace'
    const relPath = typeof req.query.path === 'string' ? req.query.path : ''
    if (!isRootPermitted(req.user, rootKey)) {
      return res.status(403).json({
        requiresPermission: true,
        root: rootKey,
        error: { message: 'Permission required before Arc can read this file.' },
      })
    }
    if (!relPath) return res.status(400).json({ error: { message: 'File path is required.' } })
    const rich = await readWorkspaceFileRich(relPath, rootKey)
    res.json({ root: rootKey, path: relPath, ...rich })
  } catch (err) {
    res.status(404).json({ error: { message: err instanceof Error ? err.message : 'File not found.' } })
  }
})

router.post('/arc/execute', async (req, res) => {
  const { tool, args = {} } = req.body || {}
  if (!tool || typeof tool !== 'string') {
    return res.status(400).json({ error: { message: 'Tool name is required.' } })
  }

  const meta = TOOL_CATALOG.find((t) => t.name === tool)
  if (!meta) {
    return res.status(400).json({ error: { message: `Unknown tool: ${tool}` } })
  }

  // Sensitive actions ALWAYS pause at a SHA-256 Approval Gate
  if (meta.sensitive) {
    const targetRoot = typeof args.root === 'string' && args.root ? args.root : 'workspace'
    const targetLabel = `${targetRoot}/${args.path || ''}`
    const title = `Arc action: ${tool} (${targetLabel})`
    const impact = `Performs irreversible local action "${tool}" on ${targetLabel}`
    const approval = await Approval.create({
      userId: req.user._id,
      agent: 'Arc executor',
      title,
      rationale: 'Destructive local file actions always require explicit human approval.',
      impact,
      preview: JSON.stringify({ tool, root: targetRoot, args }),
      risk: 'sensitive',
      actionHash: computeActionHash({ title, impact, risk: 'sensitive' }),
      requestedLabel: 'Just now',
      status: 'pending',
    })
    await Decision.create({
      userId: req.user._id,
      time: nowTimeLabel(),
      agent: 'Arc executor',
      decision: `Queued approval gate for sensitive action: ${tool}`,
      state: 'pending',
    })
    return res.status(202).json({
      requiresApproval: true,
      approvalId: approval._id,
      message: `Sensitive action "${tool}" paused at Approval Gates for review.`,
    })
  }

  try {
    if ((tool === 'list_files' || tool === 'read_file') && !isRootPermitted(req.user, args.root || 'workspace')) {
      return res.status(403).json({
        requiresPermission: true,
        error: { message: 'Permission required before Arc can access this laptop folder.' },
      })
    }
    const result = await executeSafeTool(tool, args)
    await Decision.create({
      userId: req.user._id,
      time: nowTimeLabel(),
      agent: 'Arc executor',
      decision: `Executed local tool: ${tool}${args.path ? ` (${args.path})` : ''}`,
      state: 'auto',
    })
    res.json({ ok: true, tool, result })
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: { message: err instanceof Error ? err.message : 'Tool execution failed.' },
    })
  }
})

export default router
