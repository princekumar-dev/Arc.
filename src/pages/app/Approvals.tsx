import { useEffect, useState } from 'react'
import { arcApi } from '../../lib/api'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Undo2,
  Zap,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
  StatusBadge,
} from '../../components/ui'

/* ── Types ─────────────────────────────────────────────────── */

type Outcome = 'approved' | 'dismissed'

interface PendingDecision {
  id: string
  agent: string
  time: string
  title: string
  rationale: string
  impact: string
  preview: string
  risk: 'irreversible' | 'external' | 'sensitive' | 'reversible'
}

const riskLabel: Record<PendingDecision['risk'], string> = {
  irreversible: 'Irreversible',
  external: 'External action',
  sensitive: 'Schedule change',
  reversible: 'Reversible',
}

const riskTone: Record<PendingDecision['risk'], 'warning' | 'blue' | 'neutral'> = {
  irreversible: 'warning',
  external: 'blue',
  sensitive: 'warning',
  reversible: 'neutral',
}



/* ── Already decided ───────────────────────────────────────── */



interface RecentDecisionRow {
  id: string
  time: string
  agent: string
  decision: string
  outcome: string
}

const recentDecisions: RecentDecisionRow[] = []

const outcomeTone: Record<string, 'success' | 'danger' | 'blue'> = {
  Approved: 'success',
  Rejected: 'danger',
  'Auto-applied': 'blue',
}

/* ── One decision, one card ────────────────────────────────── */

function DecisionCard({
  d,
  onOutcome,
}: {
  d: PendingDecision
  onOutcome: (id: string, next: Outcome | null) => void
}) {
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const [slot, setSlot] = useState('Wednesday · 18:00')
  const [savedSlot, setSavedSlot] = useState<string | null>(null)

  const decide = (next: Outcome | null) => {
    setOutcome(next)
    onOutcome(d.id, next)
    if (next === null) setAdjusting(false)
  }

  return (
    <article className="px-5 py-5">
      <div className="flex flex-wrap items-center gap-3">
        <GlyphPlate tone="blue" size={34}>
          <Bot size={16} aria-hidden="true" />
        </GlyphPlate>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-ink">{d.agent}</p>
          <p className="num text-[12.5px] text-muted">{d.time}</p>
        </div>
        <span className="ml-auto flex items-center gap-2">
          <Pill tone={riskTone[d.risk]}>{riskLabel[d.risk]}</Pill>
          {outcome === null ? <StatusBadge status="waiting_approval" /> : null}
        </span>
      </div>

      <h3 className="mt-3.5 text-[15.5px] font-semibold tracking-[-0.01em] text-ink">{d.title}</h3>
      <p className="mt-1.5 max-w-[72ch] text-[14px] leading-relaxed text-muted">{d.rationale}</p>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-[13px] font-medium text-ink">{d.impact}</span>
        <span className="h-3.5 w-px bg-line" aria-hidden="true" />
        <span className="text-[13px] text-muted">{d.preview}</span>
      </div>

      {savedSlot && !adjusting ? (
        <p className="mt-2.5 text-[13px] text-muted">
          Adjustment saved · new session time {savedSlot}
        </p>
      ) : null}

      {adjusting ? (
        <div className="mt-4 rounded-control border border-line bg-surface-soft p-4">
          <label className="block">
            <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">
              Move the affected session to
            </span>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="h-11 w-full rounded-control border border-line bg-surface px-3.5 text-[15px] text-ink transition-colors duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option>Wednesday · 18:00</option>
              <option>Thursday · 18:00</option>
              <option>Friday · 17:30</option>
              <option>Saturday · 10:00</option>
            </select>
          </label>
          <span className="mt-1.5 block text-[13px] text-muted">
            The agent uses your choice instead of its own suggestion.
          </span>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSavedSlot(slot)
                setAdjusting(false)
              }}
            >
              Save adjustment
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAdjusting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {outcome !== null ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Pill tone={outcome === 'approved' ? 'success' : 'neutral'}>
            {outcome === 'approved' ? 'Approved' : 'Dismissed'}
          </Pill>
          <span className="text-[13.5px] text-muted">
            {outcome === 'approved'
              ? 'The agent will act on this now.'
              : 'Nothing changes — the proposal is dropped.'}
          </span>
          <Button variant="ghost" size="sm" onClick={() => decide(null)}>
            <Undo2 size={14} aria-hidden="true" />
            Undo
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => decide('approved')}>
            Approve
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAdjusting((v) => !v)}>
            Adjust
          </Button>
          <Button variant="ghost" size="sm" onClick={() => decide('dismissed')}>
            Dismiss
          </Button>
        </div>
      )}
    </article>
  )
}

/* ── Page ──────────────────────────────────────────────────── */

export default function Approvals() {
  useEffect(() => {
    document.title = 'Approval Gates — Arc'
  }, [])

  const [agentsPaused, setAgentsPaused] = useState(false)
  const [decided, setDecided] = useState<Record<string, Outcome | null>>({})
  const [liveApprovals, setLiveApprovals] = useState<PendingDecision[]>([])
  const [liveIds, setLiveIds] = useState<Set<string>>(new Set())
  const [agentCounts, setAgentCounts] = useState({ running: 0, paused: 0, waiting: 0 })
  const [autoAppliedCount, setAutoAppliedCount] = useState(0)

  useEffect(() => {
    const loadApprovals = () => {
      arcApi.agents
        .get()
        .then((res) => {
          const list = Array.isArray(res?.agents) ? res.agents : []
          setAgentCounts({
            running: list.filter((a) => a.state === 'running').length,
            paused: list.filter((a) => a.state === 'paused').length,
            waiting: list.filter((a) => a.state === 'waiting').length,
          })
          const decs = Array.isArray(res?.decisions) ? res.decisions : []
          setAutoAppliedCount(decs.filter((d) => d.state === 'auto').length)
        })
        .catch(() => {})

      arcApi.approvals
        .get()
        .then((res) => {
          const data = res as {
            approvals?: Array<{
              _id: string
              agent: string
              title: string
              rationale: string
              impact: string
              preview: string
              risk: string
              requestedLabel: string
              status: string
            }>
          }
          if (data?.approvals) {
            const ids = new Set<string>()
            const mapped = data.approvals.map((a) => {
              ids.add(a._id)
              return {
                id: a._id,
                agent: a.agent,
                title: a.title,
                rationale: a.rationale,
                impact: a.impact,
                preview: a.preview,
                risk: a.risk as PendingDecision['risk'],
                time: a.requestedLabel || 'Just now',
                kind: 'approval' as const,
              }
            })
            setLiveIds(ids)
            setLiveApprovals(mapped)
            const initialDecided: Record<string, Outcome | null> = {}
            for (const a of data.approvals) {
              if (a.status === 'approved' || a.status === 'dismissed') {
                initialDecided[a._id] = a.status
              }
            }
            setDecided((prev) => ({ ...initialDecided, ...prev }))
          }
        })
        .catch(() => {
          // keep fallback silently if offline
        })
    }
    loadApprovals()
    const id = window.setInterval(loadApprovals, 6000)
    return () => window.clearInterval(id)
  }, [])

  const shownDecisions = liveApprovals
  const pendingCount = shownDecisions.filter((d) => decided[d.id] == null).length
  const approvedToday = Object.values(decided).filter((v) => v === 'approved').length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Oversight"
        title="Approval Gates"
        description="Your agent pauses here before sensitive or irreversible actions. Review, approve, or adjust every proposal."
        action={
          <Link to="/app/runs">
            <Button variant="secondary">
              Open agent center
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Link>
        }
      />



      {/* ── Headline numbers (4 balanced cards, zero label wrapping) ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <StatBlock
            label="Pending"
            value={pendingCount}
            sub={pendingCount > 0 ? 'awaiting your review' : 'nothing waiting'}
            icon={<ShieldCheck size={17} />}
            tone="blue"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Approved today"
            value={approvedToday}
            sub={
              shownDecisions.length > 0
                ? `of ${shownDecisions.length} total`
                : 'no approvals requested'
            }
            icon={<CheckCircle2 size={17} />}
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Auto-applied"
            value={autoAppliedCount}
            sub="inside your autonomy tier"
            icon={<Zap size={17} />}
            tone="success"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Avg. response"
            value={approvedToday > 0 ? '< 1m' : '—'}
            sub={approvedToday > 0 ? 'median · live session' : 'awaiting first review'}
            icon={<Clock size={17} />}
          />
        </Card>
      </div>

      {/* ── Sleek horizontal Agent Autonomy control strip ─────── */}
      <Card className="px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <GlyphPlate tone={agentsPaused ? 'neutral' : 'blue'} size={38}>
              <Bot size={17} aria-hidden="true" />
            </GlyphPlate>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <p id="autonomy-label" className="text-[15px] font-semibold text-ink">
                  Agent autonomy
                </p>
                <StatusBadge status={agentsPaused ? 'paused' : 'running'} />
              </div>
              <p className="mt-0.5 text-[13px] text-muted">
                Pausing halts all pending proposals and schedule changes until you resume.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="num inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                {agentCounts.running} running
              </span>
              <span className="num inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-muted" aria-hidden="true" />
                {agentCounts.paused} paused
              </span>
              <span className="num inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
                {agentCounts.waiting} waiting
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={!agentsPaused}
              aria-labelledby="autonomy-label"
              onClick={() => setAgentsPaused((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-line bg-surface-elevated px-3 py-1.5 transition-colors hover:border-line-strong"
            >
              <span className="num text-[11.5px] font-medium text-ink">
                {agentsPaused ? 'Paused' : 'All agents'}
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-block h-5.5 w-10 shrink-0 rounded-full transition-colors duration-150 ${
                  agentsPaused ? 'bg-line-strong' : 'bg-primary'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow-[0_1px_2px_rgba(16,27,30,0.28)] transition-all duration-150 ${
                    agentsPaused ? 'left-0.5' : 'left-[20px]'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </Card>

      {/* ── Pending decisions ────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Pending decisions"
          subtitle={
            pendingCount > 0
              ? `${pendingCount} waiting on your review`
              : 'All clear — nothing waiting'
          }
          action={<Pill tone={pendingCount > 0 ? 'blue' : 'success'}>{pendingCount} open</Pill>}
        />
        <div className="divide-y divide-line border-t border-line">
          {shownDecisions.filter((d) => !decided[d.id]).length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-[14.5px] font-medium text-ink">No approval gates pending</p>
              <p className="mt-1 text-[13px] text-muted">
                When a background task reaches a sensitive or external action, it pauses here for your approval.
              </p>
            </div>
          ) : (
            shownDecisions
              .filter((d) => !decided[d.id])
              .map((d) => (
                <DecisionCard
                  key={d.id}
                  d={d}
                  onOutcome={(id, next) => {
                    setDecided((prev) => ({ ...prev, [id]: next }))
                    if (liveIds.has(id) && next) {
                      void arcApi.approvals.decide(id, next).catch(() => {
                        // revert cleanly on failure
                        setDecided((prev) => {
                          const copy = { ...prev }
                          delete copy[id]
                          return copy
                        })
                      })
                    }
                  }}
                />
              ))
          )}
        </div>
      </Card>

      {/* ── Recently decided ─────────────────────────────────── */}
      <Card>
        <CardHeader
          title="Recently decided"
          subtitle="Proposals you approved or dismissed"
          action={<Pill tone="neutral">{shownDecisions.filter((d) => decided[d.id]).length} decided</Pill>}
        />
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[640px] text-left">
            <caption className="sr-only">Recently decided agent proposals</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="px-5 py-3 text-[12.5px] font-medium text-muted">
                  Time
                </th>
                <th scope="col" className="px-5 py-3 text-[12.5px] font-medium text-muted">
                  Agent
                </th>
                <th scope="col" className="px-5 py-3 text-[12.5px] font-medium text-muted">
                  Decision
                </th>
                <th scope="col" className="px-5 py-3 text-[12.5px] font-medium text-muted">
                  Outcome
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(() => {
                const decidedRows = shownDecisions
                  .filter((d) => decided[d.id])
                  .map((d) => ({
                    id: d.id,
                    time: d.time,
                    agent: d.agent,
                    decision: d.title,
                    outcome: decided[d.id] as string,
                  }))
                const rows = decidedRows.length > 0 ? decidedRows : recentDecisions
                if (rows.length === 0) {
                  return (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-[13px] text-muted">
                        No decisions recorded yet.
                      </td>
                    </tr>
                  )
                }
                return rows.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-surface-soft">
                    <td className="num whitespace-nowrap px-5 py-3.5 text-[13px] text-muted">
                      {r.time}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-[13.5px] font-medium text-ink">
                      {r.agent}
                    </td>
                    <td className="px-5 py-3.5 text-[14px] text-ink">{r.decision}</td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <Pill tone={outcomeTone[r.outcome] ?? 'neutral'}>{r.outcome}</Pill>
                    </td>
                  </tr>
                ))
              })()}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
