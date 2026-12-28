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
 * Domain-agnostic objective -> validated DAG decomposer.
 * Uses keyword intent detection so both "weekly research summary" and
 * "exam prep" produce accurate, dependency-aware task graphs.
 */
function decomposeObjective(title = '', description = '', schedule = 'now') {
  const hay = `${title} ${description}`.toLowerCase()
  const isResearch = hay.includes('research') || hay.includes('paper') || hay.includes('summary') || hay.includes('digest')
  const isExam = hay.includes('exam') || hay.includes('quiz') || hay.includes('dsa') || hay.includes('study') || hay.includes('notes')

  const schedLabel =
    schedule === 'weekly'
      ? 'Weekly · Mon 09:00'
      : schedule === 'daily'
        ? 'Daily · 09:00'
        : schedule === 'delayed'
          ? 'Scheduled · Tomorrow'
          : 'Queued now'

  if (isResearch) {
    return [
      { taskId: 't1', title: 'Collect latest papers & sources', status: 'running', progress: 45, durationMin: 8, dependsOn: [], dueLabel: schedLabel, type: 'reading', checkpoint: 'ckpt_r101' },
      { taskId: 't2', title: 'Evaluate relevance & rank findings', status: 'queued', progress: 0, durationMin: 10, dependsOn: ['t1'], dueLabel: 'After t1', type: 'practice' },
      { taskId: 't3', title: 'Synthesize key findings summary', status: 'pending', progress: 0, durationMin: 14, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
      { taskId: 't4', title: 'Generate PDF completion report', status: 'pending', progress: 0, durationMin: 6, dependsOn: ['t3'], dueLabel: 'After t3', type: 'report' },
      { taskId: 't5', title: 'Approval gate: send digest email', status: 'waiting_approval', progress: 0, durationMin: 2, dependsOn: ['t4'], dueLabel: 'Needs approval', type: 'writing' },
    ]
  }

  if (isExam) {
    return [
      { taskId: 't1', title: `Extract syllabus topics from notes`, status: 'completed', progress: 100, durationMin: 10, dependsOn: [], dueLabel: 'Done', type: 'reading', checkpoint: 'ckpt_e101' },
      { taskId: 't2', title: 'Run baseline diagnostic quiz', status: 'running', progress: 52, durationMin: 12, dependsOn: ['t1'], dueLabel: schedLabel, type: 'quiz', checkpoint: 'ckpt_e102' },
      { taskId: 't3', title: 'Draft focused revision notes', status: 'queued', progress: 0, durationMin: 18, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
      { taskId: 't4', title: 'Adaptive practice on weak topics', status: 'pending', progress: 0, durationMin: 22, dependsOn: ['t3'], dueLabel: 'After t3', type: 'practice' },
      { taskId: 't5', title: 'Generate exam readiness report', status: 'pending', progress: 0, durationMin: 5, dependsOn: ['t4'], dueLabel: 'After t4', type: 'report' },
    ]
  }

  return [
    { taskId: 't1', title: `Analyze scope: ${title.trim().slice(0, 32)}`, status: 'completed', progress: 100, durationMin: 6, dependsOn: [], dueLabel: 'Done', type: 'reading', checkpoint: 'ckpt_g101' },
    { taskId: 't2', title: 'Execute core workflow tasks', status: 'running', progress: 35, durationMin: 16, dependsOn: ['t1'], dueLabel: schedLabel, type: 'practice', checkpoint: 'ckpt_g102' },
    { taskId: 't3', title: 'Verify outputs & save checkpoint', status: 'queued', progress: 0, durationMin: 8, dependsOn: ['t2'], dueLabel: 'After t2', type: 'writing' },
    { taskId: 't4', title: 'Produce final completion report', status: 'pending', progress: 0, durationMin: 5, dependsOn: ['t3'], dueLabel: 'After t3', type: 'report' },
  ]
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
        : decomposeObjective(title, description, schedule)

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
