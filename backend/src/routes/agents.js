import { Router } from 'express'
import { Agent, Approval, Decision } from '../models/index.js'
import { resolveUser } from '../middleware/auth.js'
import { computeActionHash } from '../engine/dag.js'

const router = Router()
router.use(resolveUser)

/* Agents & Decisions */
router.get('/agents', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [agents, decisions, pendingApprovals] = await Promise.all([
      Agent.find({ userId: uid }).sort({ createdAt: 1 }),
      Decision.find({ userId: uid }).sort({ createdAt: -1 }),
      Approval.find({ userId: uid, status: 'pending' }).sort({ createdAt: -1 }),
    ])
    res.json({ agents, decisions, pendingApprovals, agentsPaused: req.user.agentsPaused })
  } catch (err) {
    next(err)
  }
})

router.patch('/agents/:id', async (req, res, next) => {
  try {
    const { state } = req.body || {}
    if (!['running', 'paused', 'waiting'].includes(state)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid agent state.' } })
    }
    const updated = await Agent.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { state, lastActive: state === 'running' ? 'Active now' : 'Paused just now' },
      { new: true },
    )
    if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Agent not found.' } })
    res.json(updated)
  } catch (err) {
    next(err)
  }
})

router.post('/agents/pause-all', async (req, res, next) => {
  try {
    await Agent.updateMany({ userId: req.user._id, state: 'running' }, { state: 'paused', lastActive: 'Paused just now' })
    req.user.agentsPaused = true
    await req.user.save()
    res.json({ agentsPaused: true })
  } catch (err) {
    next(err)
  }
})

router.post('/agents/resume-all', async (req, res, next) => {
  try {
    await Agent.updateMany({ userId: req.user._id, state: 'paused' }, { state: 'running', lastActive: 'Active now' })
    req.user.agentsPaused = false
    await req.user.save()
    res.json({ agentsPaused: false })
  } catch (err) {
    next(err)
  }
})

router.post('/agents/decisions/:id', async (req, res, next) => {
  try {
    const { state } = req.body || {}
    if (!['approved', 'rejected'].includes(state)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'state must be approved or rejected.' } })
    }
    const updated = await Decision.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { state },
      { new: true },
    )
    if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Decision not found.' } })
    res.json(updated)
  } catch (err) {
    next(err)
  }
})

/* Simulate failure -> bounded retry -> checkpoint recovery (live demo) */
router.post('/agents/simulate-recovery', async (req, res, next) => {
  try {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const checkpointId = `ckpt_${Math.random().toString(16).slice(2, 6)}`
    const decision = await Decision.create({
      userId: req.user._id,
      time: nowTime,
      agent: 'Research agent',
      decision: `Recovered from transient timeout via retry 1/3 · resumed from ${checkpointId}`,
      state: 'auto',
    })
    res.status(201).json({
      checkpoint: checkpointId,
      retriesUsed: 1,
      retriesAllowed: 3,
      decision,
    })
  } catch (err) {
    next(err)
  }
})

/* Approvals (with SHA-256 hash verification) */
router.get('/approvals', async (req, res, next) => {
  try {
    const uid = req.user._id
    const [approvals, decisions, agents] = await Promise.all([
      Approval.find({ userId: uid }).sort({ createdAt: -1 }),
      Decision.find({ userId: uid }).sort({ createdAt: -1 }).limit(10),
      Agent.find({ userId: uid }),
    ])
    res.json({
      approvals,
      recentDecisions: decisions,
      agentsPaused: req.user.agentsPaused,
      agentCounts: {
        running: agents.filter((a) => a.state === 'running').length,
        paused: agents.filter((a) => a.state === 'paused').length,
        waiting: agents.filter((a) => a.state === 'waiting').length,
      },
    })
  } catch (err) {
    next(err)
  }
})

router.post('/approvals/:id/decide', async (req, res, next) => {
  try {
    const { status } = req.body || {}
    if (!['pending', 'approved', 'dismissed'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid approval status.' } })
    }

    const approval = await Approval.findOne({ _id: req.params.id, userId: req.user._id })
    if (!approval) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Approval not found.' } })

    const currentHash = computeActionHash({ title: approval.title, impact: approval.impact, risk: approval.risk })
    if (status === 'approved' && approval.actionHash !== currentHash) {
      return res.status(409).json({
        error: { code: 'HASH_MISMATCH', message: 'Approval action changed after request — re-approval required.' },
      })
    }

    approval.status = status
    await approval.save()

    if (status !== 'pending') {
      await Decision.create({
        userId: req.user._id,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        agent: approval.agent,
        decision: approval.title,
        state: status === 'approved' ? 'approved' : 'rejected',
      })
    }

    res.json(approval)
  } catch (err) {
    next(err)
  }
})

router.post('/approvals/:id/adjust', async (req, res, next) => {
  try {
    const { slot } = req.body || {}
    if (!slot?.trim()) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'slot is required.' } })
    }
    const updated = await Approval.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { adjustedSlot: slot.trim() },
      { new: true },
    )
    if (!updated) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Approval not found.' } })
    res.json(updated)
  } catch (err) {
    next(err)
  }
})

export default router
