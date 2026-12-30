import { Router } from 'express'
import { Agent, Approval, Deadline, Goal, PlanSession, StudyDocument } from '../models/index.js'
import { resolveUser } from '../middleware/auth.js'
import { computePriorityScore, validateTaskDAG } from '../engine/dag.js'

const router = Router()
router.use(resolveUser)

/* Dashboard aggregated summary */
router.get('/dashboard', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [goals, agents, pendingApprovals, docs, deadlines] = await Promise.all([
      Goal.find({ userId: uid }).sort({ createdAt: -1 }),
      Agent.find({ userId: uid }),
      Approval.countDocuments({ userId: uid, status: 'pending' }),
      StudyDocument.countDocuments({ userId: uid }),
      Deadline.find({ userId: uid }).sort({ daysLeft: 1 }).limit(1),
    ])

    const activeGoal = goals[0] || null
    const tasks = activeGoal?.tasks || []
    const runningTask = tasks.find((t) => t.status === 'running') || null
    const queueCounts = {
      completed: tasks.filter((t) => t.status === 'completed').length,
      running: tasks.filter((t) => t.status === 'running').length,
      pending: tasks.filter((t) => t.status === 'pending' || t.status === 'queued').length,
      failed: tasks.filter((t) => t.status === 'failed').length,
    }

    res.json({
      student: req.user,
      activeGoals: goals.filter((g) => g.status === 'Active').length,
      goal: activeGoal,
      runningTask,
      queueCounts,
      pendingApprovals,
      documentsCount: docs,
      activeAgents: agents.filter((a) => a.state === 'running').length,
      nextDeadline: deadlines[0] || null,
      weekProgress: [],
    })
  } catch (err) {
    next(err)
  }
})

/* Study Planner */
router.get('/planner', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [sessions, deadlines, goals] = await Promise.all([
      PlanSession.find({ userId: uid }).sort({ dateIso: 1, start: 1 }),
      Deadline.find({ userId: uid }).sort({ daysLeft: 1 }),
      Goal.find({ userId: uid }).sort({ createdAt: -1 }),
    ])
    res.json({ sessions, deadlines, goals })
  } catch (err) {
    next(err)
  }
})

router.post('/planner/sessions', async (req, res, next) => {
  try {
    const { title, subject, dateIso, start, minutes } = req.body || {}
    if (!title?.trim() || !subject?.trim() || !dateIso) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'title, subject, and dateIso are required.' } })
    }
    const dt = new Date(`${dateIso}T00:00:00`)
    const day = dt.toLocaleDateString('en-US', { weekday: 'short' })
    const dayNum = String(dt.getDate())
    const dateLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    const created = await PlanSession.create({
      userId: req.user._id,
      title: title.trim(),
      subject: subject.trim(),
      dateIso,
      day,
      dayNum,
      dateLabel,
      start: start || '18:00',
      minutes: Number(minutes) || 45,
    })
    res.status(201).json(created)
  } catch (err) {
    next(err)
  }
})

router.delete('/planner/sessions/:id', async (req, res, next) => {
  try {
    const deleted = await PlanSession.findOneAndDelete({ _id: req.params.id, userId: req.user._id })
    if (!deleted) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } })
    res.json({ deleted: true, id: req.params.id })
  } catch (err) {
    next(err)
  }
})

/* Goal creation + DAG validation (ported from TaskPilot) */
router.post('/planner/goals/validate-dag', (req, res) => {
  const { tasks = [] } = req.body || {}
  const result = validateTaskDAG(tasks)
  res.json(result)
})

/**
 * Real AI-powered objective -> validated DAG decomposer (with domain-aware fallback).
 */
async function decomposeObjectiveWithLLM(title = '', description = '', schedule = 'now') {
  const schedLabel =
    schedule === 'weekly'
      ? 'Weekly · Mon 09:00'
      : schedule === 'daily'
        ? 'Daily · 09:00'
        : schedule === 'delayed'
          ? 'Scheduled · Tomorrow'
          : 'Queued now'

  const apiKey = process.env.LLM_API_KEY?.trim()
  if (apiKey) {
    const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '')
    const model = process.env.LLM_MODEL?.trim() || 'openai/gpt-4o-mini'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 11000)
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
          max_tokens: 550,
          temperature: 0.3,
          messages: [
            {
              role: 'system',
              content:
                'You are an autonomous task DAG planner. Break the user\'s exact objective into 4 to 6 specific, domain-accurate executable tasks with dependencies. Respond ONLY with a valid JSON array matching: [{"taskId":"t1","title":"Short specific action (4-8 words)","dependsOn":[],"durationMin":8,"type":"monitoring|research|analysis|validation|report|approval"}]. If the objective sends an email, publishes, or takes an irreversible external action, make the final task type "approval" with title starting "Approval gate: ". No markdown fences or prose.',
            },
            { role: 'user', content: `${title}\n${description}`.trim() },
          ],
        }),
      })
      if (resp.ok) {
        const data = await resp.json()
        const raw = data?.choices?.[0]?.message?.content || ''
        const match = raw.match(/\[[\s\S]*\]/)
        if (match) {
          const parsed = JSON.parse(match[0])
          if (Array.isArray(parsed) && parsed.length >= 2) {
            const cleaned = parsed.slice(0, 6).map((t, idx) => {
              const id = String(t.taskId || `t${idx + 1}`).trim()
              const deps = Array.isArray(t.dependsOn)
                ? t.dependsOn.map((d) => String(d).trim()).filter(Boolean)
                : idx > 0
                  ? [`t${idx}`]
                  : []
              const rawType = String(t.type || 'reading').toLowerCase()
              const isApproval = rawType === 'approval' || /approval gate/i.test(String(t.title || ''))
              return {
                taskId: id,
                title: String(t.title || `Execute stage ${idx + 1}`).slice(0, 64),
                status: idx === 0 ? 'queued' : 'pending',
                progress: 0,
                durationMin: Math.max(2, Math.min(60, Number(t.durationMin) || 8)),
                dependsOn: deps,
                dueLabel:
                  idx === 0
                    ? schedLabel
                    : isApproval
                      ? 'Needs approval'
                      : `After ${deps[0] || `t${idx}`}`,
                type: rawType === 'report' ? 'report' : isApproval ? 'writing' : 'practice',
              }
            })
            if (validateTaskDAG(cleaned).valid) {
              return cleaned
            }
          }
        }
      }
    } catch {
      // fall through to smart keyword fallback
    } finally {
      clearTimeout(timer)
    }
  }

  // Domain-aware fallback (never hijacks monitoring/ops with research papers!)
  const hay = `${title} ${description}`.toLowerCase()
  const isOps = /(latency|log|monitor|timeout|incident|alert|error|retry|checkpoint|api|server|worker|uptime|metric)/.test(hay)
  const isResearch = /(research|paper|arxiv|literature|citation|reading)/.test(hay)
  const needsEmailApproval = /(email|send|publish|deploy|delete|notify|slack)/.test(hay)

  if (isOps) {
    const tasks = [
      { taskId: 't1', title: 'Ingest API latency logs & error traces', status: 'queued', progress: 0, durationMin: 8, dependsOn: [], dueLabel: schedLabel, type: 'reading' },
      { taskId: 't2', title: 'Detect recurring timeout & failure spikes', status: 'pending', progress: 0, durationMin: 10, dependsOn: ['t1'], dueLabel: 'After t1', type: 'practice' },
      { taskId: 't3', title: 'Save checkpoint & validate root-cause accuracy', status: 'pending', progress: 0, durationMin: 10, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
      { taskId: 't4', title: 'Generate weekly incident summary report', status: 'pending', progress: 0, durationMin: 6, dependsOn: ['t3'], dueLabel: 'After t3', type: 'report' },
    ]
    if (needsEmailApproval) {
      tasks.push({ taskId: 't5', title: 'Approval gate: send incident summary email', status: 'pending', progress: 0, durationMin: 2, dependsOn: ['t4'], dueLabel: 'Needs approval', type: 'writing' })
    }
    return tasks
  }

  if (isResearch) {
    const tasks = [
      { taskId: 't1', title: 'Collect latest papers & sources', status: 'queued', progress: 0, durationMin: 8, dependsOn: [], dueLabel: schedLabel, type: 'reading' },
      { taskId: 't2', title: 'Evaluate relevance & rank findings', status: 'pending', progress: 0, durationMin: 10, dependsOn: ['t1'], dueLabel: 'After t1', type: 'practice' },
      { taskId: 't3', title: 'Synthesize key findings summary', status: 'pending', progress: 0, durationMin: 14, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
      { taskId: 't4', title: 'Generate completion report', status: 'pending', progress: 0, durationMin: 6, dependsOn: ['t3'], dueLabel: 'After t3', type: 'report' },
    ]
    if (needsEmailApproval) {
      tasks.push({ taskId: 't5', title: 'Approval gate: send digest email', status: 'pending', progress: 0, durationMin: 2, dependsOn: ['t4'], dueLabel: 'Needs approval', type: 'writing' })
    }
    return tasks
  }

  const tasks = [
    { taskId: 't1', title: `Analyze scope: ${title.trim().slice(0, 32)}`, status: 'queued', progress: 0, durationMin: 6, dependsOn: [], dueLabel: schedLabel, type: 'reading' },
    { taskId: 't2', title: 'Execute core workflow tasks', status: 'pending', progress: 0, durationMin: 14, dependsOn: ['t1'], dueLabel: 'After t1', type: 'practice' },
    { taskId: 't3', title: 'Verify outputs & save checkpoint', status: 'pending', progress: 0, durationMin: 8, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
    { taskId: 't4', title: 'Produce final completion report', status: 'pending', progress: 0, durationMin: 5, dependsOn: ['t3'], dueLabel: 'After t3', type: 'report' },
  ]
  if (needsEmailApproval) {
    tasks.push({ taskId: 't5', title: 'Approval gate: execute external action', status: 'pending', progress: 0, durationMin: 2, dependsOn: ['t4'], dueLabel: 'Needs approval', type: 'writing' })
  }
  return tasks
}

router.post('/planner/goals', async (req, res, next) => {
  try {
    const { title, description, deadlineIso, priority = 'medium', schedule = 'now', tasks } = req.body || {}
    if (!title?.trim()) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Objective title is required.' } })
    }
    const effectiveIso =
      deadlineIso || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    const dt = new Date(`${effectiveIso}T00:00:00`)
    const daysLeft = Math.max(1, Math.ceil((dt.getTime() - Date.now()) / 86400000))
    const deadlineLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

    const planTasks =
      Array.isArray(tasks) && tasks.length > 0
        ? tasks
        : await decomposeObjectiveWithLLM(title, description, schedule)

    const dagCheck = validateTaskDAG(planTasks)
    if (!dagCheck.valid) {
      return res.status(422).json({ error: { code: 'INVALID_DAG', message: 'Task graph validation failed.', details: dagCheck.errors } })
    }

    const goal = await Goal.create({
      userId: req.user._id,
      title: title.trim(),
      description: description || `Autonomous objective · ${schedule} schedule`,
      deadlineIso: effectiveIso,
      deadlineLabel,
      daysLeft,
      status: 'Active',
      completion: Math.round(
        (planTasks.filter((t) => t.status === 'completed').length / Math.max(1, planTasks.length)) * 100,
      ),
      tasks: planTasks,
    })

    res.status(201).json({
      goal,
      topologicalOrder: dagCheck.order,
      priorityScore: computePriorityScore({ daysLeft, userPriority: priority }),
      schedule,
      priority,
    })
  } catch (err) {
    next(err)
  }
})

export default router
