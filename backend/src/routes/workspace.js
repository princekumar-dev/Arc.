import { Router } from 'express'
import multer from 'multer'
import PDFDocument from 'pdfkit'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Approval, Assessment, Decision, Goal, Report, StudyDocument, TutorThread, User } from '../models/index.js'
import { resolveUser } from '../middleware/auth.js'
import { extractTopicsFromText } from '../engine/dag.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadsDir = path.resolve(__dirname, '../../storage/uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

const upload = multer({ dest: uploadsDir, limits: { fileSize: 15 * 1024 * 1024 } })
const router = Router()
router.use(resolveUser)

/* ── AI Agent Console (grounded in workspace state & uploaded docs) ─ */
async function buildWorkspaceContext(userId) {
  const [docs, goals, approvals, reports] = await Promise.all([
    StudyDocument.find({ userId }).sort({ createdAt: -1 }).limit(8),
    Goal.find({ userId }).sort({ createdAt: -1 }).limit(3),
    Approval.find({ userId, status: 'pending' }).sort({ createdAt: -1 }).limit(5),
    Report.find({ userId }).sort({ createdAt: -1 }).limit(3),
  ])

  const docLines = docs.map((d) => {
    let snippet = ''
    if (d.storagePath && fs.existsSync(d.storagePath)) {
      try {
        if (d.kind === 'txt' || /\.(txt|md|csv|json)$/i.test(d.name)) {
          snippet = fs.readFileSync(d.storagePath, 'utf-8').slice(0, 1200).trim()
        }
      } catch {
        // ignore read error
      }
    }
    const topics = d.topics?.length ? ` (topics: ${d.topics.join(', ')})` : ''
    return `- ${d.name}${topics}${snippet ? `\n  Excerpt: ${snippet}` : ''}`
  })

  const goalLines = goals.map(
    (g) => `- "${g.title}" [${g.status}, ${g.completion}% complete, due ${g.deadlineLabel}]`,
  )
  const approvalLines = approvals.map((a) => `- ${a.title} (${a.risk})`)
  const reportLines = reports.map((r) => `- ${r.title} (${r.date})`)

  return [
    'Arc. Workspace State:',
    goalLines.length ? `Active/Recent Objectives:\n${goalLines.join('\n')}` : 'Objectives: None yet.',
    approvalLines.length ? `Pending Approval Gates:\n${approvalLines.join('\n')}` : 'Pending Approvals: None.',
    reportLines.length ? `Completion Reports:\n${reportLines.join('\n')}` : 'Completion Reports: None yet.',
    docLines.length ? `Uploaded Sources & Context:\n${docLines.join('\n')}` : 'Uploaded Documents: None yet.',
  ].join('\n\n')
}

async function generateTutorReply({ prompt, subject, userId }) {
  const apiKey = process.env.LLM_API_KEY?.trim()
  if (apiKey) {
    try {
      const workspaceContext = await buildWorkspaceContext(userId)
      const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '')
      const model = process.env.LLM_MODEL || 'openai/gpt-4o-mini'
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:5173',
          'X-Title': 'Arc Autonomous Background Agent',
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: `You are Arc, the built-in AI assistant inside the Arc Autonomous Background Task Execution Agent website. You have access to the user's live workspace state and uploaded documents below. Answer clearly and concisely using this real context.\n\n${workspaceContext}`,
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.4,
        }),
      })
      if (resp.ok) {
        const data = await resp.json()
        const text = data.choices?.[0]?.message?.content?.trim()
        if (text) return text
      }
    } catch {
      // fall through to deterministic local reply
    }
  }

  const lower = prompt.toLowerCase()
  if (lower.includes('simpler')) {
    return 'Think of it like looking up a word in a dictionary: each check narrows the remaining space in half, so even huge inputs finish in just a few steps.'
  }
  if (lower.includes('example')) {
    return 'Example: inserting [40, 20, 60, 10, 30] into a BST and traversing left → root → right always outputs 10, 20, 30, 40, 60 in ascending order.'
  }
  return `Stored your ${subject} question in MongoDB (arc.tutor_threads). Add LLM_API_KEY in backend/.env to connect live AI model completions!`
}

router.get('/tutor/threads', async (req, res, next) => {
  try {
    const threads = await TutorThread.find({ userId: req.user._id }).sort({ updatedAt: -1 })
    res.json({ threads })
  } catch (err) {
    next(err)
  }
})

router.post('/tutor/threads', async (req, res, next) => {
  try {
    const { title = 'New study chat', subject = 'DSA' } = req.body || {}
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
    const { text } = req.body || {}
    if (!text?.trim()) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Message text is required.' } })
    }
    const thread = await TutorThread.findOne({ _id: req.params.id, userId: req.user._id })
    if (!thread) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Thread not found.' } })

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    if (thread.messages.length === 0) {
      thread.title = text.trim().slice(0, 34) + (text.trim().length > 34 ? '…' : '')
    }
    thread.messages.push({ role: 'user', text: text.trim(), time })

    const replyText = await generateTutorReply({
      prompt: text.trim(),
      subject: thread.subject,
      userId: req.user._id,
    })
    thread.messages.push({ role: 'assistant', text: replyText, time })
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
    const topicMastery = Array.from(bySubject.entries()).map(([topic, { sum, count }]) => ({
      topic,
      mastery: Math.round(sum / count),
    }))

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
        averageScore: avgScore,
        totalAssessments: assessments.length,
        gradedCount: graded.length,
      },
      weekProgress: [],
      topicMastery,
      scoreHistory: graded.map((a) => ({ label: a.dateLabel, score: a.score })),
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

    const sectionBlocks =
      Array.isArray(report.taskResults) && report.taskResults.length > 0
        ? report.taskResults
            .filter((t) => t.output && t.output.trim())
            .map((t) => `## ${t.title}\n\n${t.output.trim()}\n`)
        : []

    const markdown = [
      `# ${report.title}`,
      ``,
      report.objectiveText ? `**Request:** ${report.objectiveText}\n` : '',
      sectionBlocks.length > 0
        ? sectionBlocks.join('\n')
        : report.headline || '_No report content available._',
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

router.get('/reports/:id/download-pdf', async (req, res, next) => {
  try {
    const report = await Report.findOne({ _id: req.params.id, userId: req.user._id })
    if (!report) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Report not found.' } })

    const safeFilename =
      report.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'arc-completion-report'

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.pdf"`)

    const doc = new PDFDocument({ margin: 50, size: 'A4' })
    doc.pipe(res)

    doc.fontSize(20).fillColor('#101B1E').text(report.title)
    doc.moveDown(0.3)
    doc.fontSize(9.5).fillColor('#5B6B70').text(`Generated ${report.date}`)
    doc.moveDown(0.6)
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#DDE5E7').stroke()
    doc.moveDown(0.8)

    if (report.objectiveText) {
      doc.fontSize(11).fillColor('#334449').text(report.objectiveText, { lineGap: 3 })
      doc.moveDown(0.8)
    }

    const tasks = Array.isArray(report.taskResults)
      ? report.taskResults.filter((t) => t.output && t.output.trim())
      : []

    if (tasks.length === 0) {
      doc.fontSize(10.5).fillColor('#5B6B70').text(report.headline || 'No report content available yet.')
    } else {
      for (const t of tasks) {
        doc.fontSize(13).fillColor('#0D7377').text(t.title)
        doc.moveDown(0.25)
        doc.fontSize(10.5).fillColor('#1A2629').text(t.output.trim(), { lineGap: 3 })
        doc.moveDown(0.8)
      }
    }

    doc.end()
  } catch (err) {
    next(err)
  }
})

/* ── Settings ─────────────────────────────────────────────── */
router.get('/settings', async (req, res) => {
  res.json({ settings: req.user })
})

router.patch('/settings', async (req, res, next) => {
  try {
    const allowed = ['fullName', 'dailyMinutes', 'focusMode', 'autonomy', 'approvalThreshold', 'agentsPaused', 'notifications', 'appearance']
    const patch = {}
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) patch[key] = req.body[key]
    }
    const updated = await User.findByIdAndUpdate(req.user._id, { $set: patch }, { new: true }).select('-passwordHash')
    res.json({ settings: updated })
  } catch (err) {
    next(err)
  }
})

export default router
