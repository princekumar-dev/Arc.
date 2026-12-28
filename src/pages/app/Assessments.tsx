import { useEffect, useState } from 'react'
import { Award, Check, ClipboardCheck, ListChecks, X } from 'lucide-react'
import { Card, EmptyState, GlyphPlate, PageHeader, Pill, StatBlock } from '../../components/ui'
import { ProgressRing } from '../../components/charts'
import { arcApi } from '../../lib/api'

interface LiveCheck {
  _id: string
  title: string
  subject: string
  type: string
  dateLabel: string
  score: number | null
  status: 'not_started' | 'in_progress' | 'completed' | 'review'
}

function verdictFromScore(score: number): 'Excellent' | 'Good' | 'Needs review' {
  if (score >= 85) return 'Excellent'
  if (score >= 65) return 'Good'
  return 'Needs review'
}

function verdictTone(verdict: string): 'success' | 'blue' | 'warning' {
  if (verdict === 'Excellent') return 'success'
  if (verdict === 'Good') return 'blue'
  return 'warning'
}

function verdictIcon(verdict: string) {
  if (verdict === 'Excellent') return <Award size={12} strokeWidth={2.5} aria-hidden="true" />
  if (verdict === 'Good') return <Check size={12} strokeWidth={2.5} aria-hidden="true" />
  return <X size={12} strokeWidth={2.5} aria-hidden="true" />
}

export default function Assessments() {
  useEffect(() => {
    document.title = 'Checks & Validation — Arc'
  }, [])

  const [checks, setChecks] = useState<LiveCheck[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    arcApi.assessments
      .list()
      .then((res) => {
        const data = res as { assessments?: LiveCheck[] }
        setChecks(Array.isArray(data?.assessments) ? data.assessments : [])
      })
      .catch(() => setChecks([]))
      .finally(() => setLoading(false))
  }, [])

  const scored = checks.filter((c) => typeof c.score === 'number')
  const avg = scored.length
    ? Math.round(scored.reduce((s, c) => s + (c.score || 0), 0) / scored.length)
    : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Checks & Validation"
        description="Verify outputs, evaluate relevance, and review run checks recorded in MongoDB."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <StatBlock
            label="Total checks"
            value={checks.length}
            sub="saved in MongoDB"
            icon={<ListChecks size={16} />}
            tone="blue"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Completed"
            value={scored.length}
            sub={`${checks.length - scored.length} pending`}
            icon={<ClipboardCheck size={16} />}
            tone="success"
          />
        </Card>
        <Card className="p-5">
          <StatBlock
            label="Average score"
            value={`${avg}%`}
            sub={scored.length ? 'across verified runs' : 'awaiting first check'}
            icon={<Award size={16} />}
          />
        </Card>
      </div>

      {loading ? (
        <Card className="p-8 text-center">
          <p className="text-[14px] text-muted">Loading checks…</p>
        </Card>
      ) : checks.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardCheck size={20} />}
            title="No validation checks yet"
            body="When your background agent generates verification checks or relevance evaluations, they will appear here automatically."
          />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {checks.map((item) => {
            const hasScore = typeof item.score === 'number'
            const verdict = hasScore ? verdictFromScore(item.score!) : item.status
            return (
              <Card key={item._id} className="p-5">
                <div className="flex items-center gap-5">
                  {hasScore ? (
                    <ProgressRing value={item.score!} size={96} stroke={10} label="score">
                      <>
                        <span className="num text-[22px] leading-none text-ink">{item.score}%</span>
                        <span className="mt-1 text-[11px] font-medium text-muted">score</span>
                      </>
                    </ProgressRing>
                  ) : (
                    <GlyphPlate tone="blue" size={44}>
                      <ListChecks size={18} />
                    </GlyphPlate>
                  )}

                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold leading-snug text-ink">{item.title}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Pill tone={hasScore ? verdictTone(verdict) : 'neutral'}>
                        {hasScore ? verdictIcon(verdict) : null}
                        {verdict}
                      </Pill>
                      <Pill tone="blue">{item.subject}</Pill>
                      <span className="num text-[12px] text-muted">{item.dateLabel}</span>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
