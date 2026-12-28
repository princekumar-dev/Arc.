import { useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  ListChecks,
  Plus,
  Target,
} from 'lucide-react'
import {
  Button,
  Card,
  CardHeader,
  Field,
  GlyphPlate,
  PageHeader,
  Pill,
  StatBlock,
  StatusBadge,
} from '../../components/ui'
import {
  deadlines,
  demoNote,
  goal,
  sessions as weekSessions,
  subjects,
} from '../../lib/data'
import type { Session as WeekSession } from '../../lib/data'

const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const todayIndex = 0 // Monday, Dec 28 2026 — exam day is Wednesday Dec 30
const currentIso = '2026-12-28'

const stateMap: Record<string, { badge: 'pending' | 'queued'; tone: 'warning' | 'neutral' }> = {
  due: { badge: 'pending', tone: 'warning' },
  upcoming: { badge: 'queued', tone: 'neutral' },
}

/* ── Small select that matches the Field styling ────────────── */

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-semibold text-ink">{label}</span>
      <select
        value={value}
        onChange={onChange}
        className="h-12 w-full rounded-control border border-line bg-surface px-4 text-[15px] text-ink transition-colors duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
      >
        {children}
      </select>
    </label>
  )
}

export default function Planner() {
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedDay, setSelectedDay] = useState(todayIndex)
  const [sessions, setSessions] = useState<WeekSession[]>(weekSessions)
  const [formOpen, setFormOpen] = useState(false)
  const [savedLabel, setSavedLabel] = useState<string | null>(null)
  const [subjectShort, setSubjectShort] = useState('DSA')
  const [date, setDate] = useState(currentIso)
  const [time, setTime] = useState('18:00')
  const [duration, setDuration] = useState('45')

  /* Week arithmetic — Dec 28 2026 (Mon) → Jan 3 2027 (Sun) */
  const start = new Date(2026, 11, 28 + weekOffset * 7)
  const end = new Date(2026, 11, 34 + weekOffset * 7)
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const rangeLabel =
    start.getFullYear() === end.getFullYear()
      ? `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`
      : `${fmt(start)}, ${start.getFullYear()} – ${fmt(end)}, ${end.getFullYear()}`
  const dayDate = (i: number) => new Date(2026, 11, 28 + weekOffset * 7 + i)
  const isoOf = (i: number) => {
    const d = dayDate(i)
    const m = `${d.getMonth() + 1}`.padStart(2, '0')
    const day = `${d.getDate()}`.padStart(2, '0')
    return `${d.getFullYear()}-${m}-${day}`
  }
  const dayIndexOf = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    if (!y || !m || !d) return null
    const diff = Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / 86_400_000)
    return diff >= 0 && diff < 7 ? diff : null
  }

  const visible = weekOffset === 0 ? sessions : []
  const totalMinutes = visible.reduce((t, s) => t + s.minutes, 0)
  const weekdayCount = visible.filter((s) => weekDayLabels.indexOf(s.day) < 5).length
  const weekendCount = visible.length - weekdayCount
  const coveredNames = Array.from(new Set(visible.map((s) => s.subject)))
  const dayTotals = weekDayLabels.map((label) =>
    visible.filter((s) => s.day === label).reduce((t, s) => t + s.minutes, 0),
  )
  const onTrack = dayTotals.filter((t) => t >= goal.minutesPerDay).length

  const openForm = () => {
    setFormOpen((v) => !v)
    setSavedLabel(null)
  }

  const saveSession = (e: FormEvent) => {
    e.preventDefault()
    const day = dayIndexOf(date) ?? selectedDay
    const minutes = Math.max(15, Number(duration) || 45)
    const d = dayDate(day)
    const subj = subjects.find((s) => s.short === subjectShort) ?? subjects[0]
    setSessions((prev) => [
      ...prev,
      {
        id: `ns${prev.length + 1}`,
        day: weekDayLabels[day],
        dayNum: `${d.getDate()}`,
        dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        subject: subj.short,
        title: `${subj.name} focus session`,
        start: time,
        minutes,
      },
    ])
    setSelectedDay(day)
    setSavedLabel(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
  }

  return (
    <div className="space-y-6">
      <p className="text-[12.5px] text-muted">{demoNote}</p>

      <PageHeader
        title="Task Scheduler"
        description="Schedule tasks, manage dependencies, handle delayed actions, and keep deadlines on track."
        action={
          <Button onClick={openForm} aria-expanded={formOpen}>
            <Plus size={16} aria-hidden="true" />
            Plan a session
          </Button>
        }
      />

      {/* ── Inline planning form ──────────────────────────────── */}
      {formOpen ? (
        <Card className="p-5">
          <form onSubmit={saveSession} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SelectField
              label="Subject"
              value={subjectShort}
              onChange={(e) => setSubjectShort(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.short}>
                  {s.name}
                </option>
              ))}
            </SelectField>
            <Field
              label="Date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                const day = dayIndexOf(e.target.value)
                if (day !== null) setSelectedDay(day)
              }}
            />
            <Field label="Time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            <Field
              label="Duration"
              type="number"
              min={15}
              step={15}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              hint="minutes"
            />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-4">
              <Button type="submit">Save session</Button>
              <Button type="button" variant="secondary" onClick={openForm}>
                Cancel
              </Button>
              {savedLabel ? (
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status="completed" />
                  <span className="text-[13px] text-muted">Session saved to {savedLabel}.</span>
                </span>
              ) : null}
            </div>
          </form>
        </Card>
      ) : null}

      {/* ── Week view + deadlines ─────────────────────────────── */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                aria-label="Previous week"
                onClick={() => setWeekOffset((w) => w - 1)}
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <span className="num text-[14.5px] font-semibold text-ink">{rangeLabel}</span>
              <Button
                variant="outline"
                size="sm"
                aria-label="Next week"
                onClick={() => setWeekOffset((w) => w + 1)}
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setWeekOffset(0)
                setSelectedDay(todayIndex)
                setDate(currentIso)
              }}
            >
              Today
            </Button>
          </div>

          <div className="px-5 py-5">
            {/* Clean 7-day clickable strip — zero cramped columns */}
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {weekDayLabels.map((label, i) => {
                const isToday = weekOffset === 0 && i === todayIndex
                const isSelected = selectedDay === i
                const daySessions = visible.filter((s) => s.day === label)
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    onClick={() => {
                      setSelectedDay(i)
                      setDate(isoOf(i))
                    }}
                    className={`flex cursor-pointer flex-col items-center rounded-control border px-2 py-2.5 transition-all duration-150 ${
                      isSelected
                        ? 'border-primary bg-primary text-on-primary shadow-[0_2px_8px_rgba(13,115,119,0.18)]'
                        : isToday
                          ? 'border-primary/40 bg-primary-soft/70 text-ink hover:border-primary'
                          : 'border-line bg-surface-elevated text-ink hover:border-line-strong hover:bg-surface-soft'
                    }`}
                  >
                    <span
                      className={`num text-[10.5px] uppercase tracking-[0.06em] ${
                        isSelected ? 'text-on-primary/85' : isToday ? 'text-primary' : 'text-muted'
                      }`}
                    >
                      {label}
                    </span>
                    <span
                      className={`font-editorial mt-1 text-[22px] leading-none ${
                        isSelected ? 'text-on-primary' : 'text-ink'
                      }`}
                    >
                      {dayDate(i).getDate()}
                    </span>
                    <span className="mt-2 flex h-1.5 items-center gap-1" aria-hidden="true">
                      {daySessions.slice(0, 4).map((s) => {
                        const color = subjects.find((x) => x.short === s.subject)?.color ?? '#0D7377'
                        return (
                          <span
                            key={s.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.85)' : color }}
                          />
                        )
                      })}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Selected day full-width spacious agenda */}
            <div className="mt-5 border-t border-line pt-5">
              {(() => {
                const activeLabel = weekDayLabels[selectedDay]
                const daySessions = visible
                  .filter((s) => s.day === activeLabel)
                  .sort((a, b) => a.start.localeCompare(b.start))
                const totalMins = daySessions.reduce((sum, s) => sum + s.minutes, 0)
                const prettyDay = dayDate(selectedDay).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })

                return (
                  <>
                    <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-editorial text-[21px] font-normal text-ink">
                        {prettyDay}
                        {weekOffset === 0 && selectedDay === todayIndex ? (
                          <span className="num ml-2 rounded-full bg-primary-soft px-2.5 py-0.5 align-middle text-[10.5px] uppercase tracking-[0.06em] text-primary">
                            Today
                          </span>
                        ) : null}
                      </h3>
                      <span className="num text-[12px] text-muted">
                        {daySessions.length} {daySessions.length === 1 ? 'session' : 'sessions'} · {totalMins} min
                      </span>
                    </div>

                    {daySessions.length === 0 ? (
                      <div className="rounded-card border border-dashed border-line-strong bg-surface-soft/50 px-5 py-10 text-center">
                        <p className="text-[14.5px] font-medium text-ink">Open study day</p>
                        <p className="mt-1 text-[13px] text-muted">
                          No sessions scheduled for {prettyDay}. Use “Plan a session” to add one.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface-elevated">
                        {daySessions.map((s) => {
                          const subj = subjects.find((x) => x.short === s.subject)
                          const color = subj?.color ?? '#0D7377'
                          return (
                            <li
                              key={s.id}
                              className="flex flex-wrap items-center gap-4 px-4.5 py-4 transition-colors hover:bg-surface-soft/70"
                            >
                              <div className="w-[70px] shrink-0">
                                <span className="num block text-[14px] font-semibold text-ink">
                                  {s.start}
                                </span>
                                <span className="num block text-[11.5px] text-muted">
                                  {s.minutes} min
                                </span>
                              </div>
                              <span
                                className="h-9 w-1 shrink-0 rounded-full"
                                style={{ backgroundColor: color }}
                                aria-hidden="true"
                              />
                              <div className="min-w-[10rem] flex-1">
                                <p className="text-[14.5px] font-semibold text-ink">{s.title}</p>
                                <p className="mt-0.5 text-[12.5px] text-muted">
                                  {subj?.name ?? s.subject}
                                </p>
                              </div>
                              <Pill tone="neutral">{s.subject}</Pill>
                            </li>
                          )
                        })}
                      </ul>
                    )}

                    {/* Weekly subject breakdown strip */}
                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                      <span className="num mr-1 text-[10.5px] uppercase tracking-[0.08em] text-muted">
                        Week load
                      </span>
                      {subjects.map((sub) => {
                        const mins = visible
                          .filter((s) => s.subject === sub.short)
                          .reduce((sum, s) => sum + s.minutes, 0)
                        if (mins === 0) return null
                        return (
                          <span
                            key={sub.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 py-1 text-[12px] text-ink"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: sub.color }}
                              aria-hidden="true"
                            />
                            <span className="font-medium">{sub.short}</span>
                            <span className="num text-muted">
                              {(mins / 60).toFixed(mins % 60 === 0 ? 0 : 1)}h
                            </span>
                          </span>
                        )
                      })}
                    </div>
                  </>
                )
              })()}
            </div>

            {weekOffset !== 0 ? (
              <p className="mt-4 text-[13px] text-muted">
                Viewing {rangeLabel} — click “Today” to return to the active exam week.
              </p>
            ) : null}
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Upcoming deadlines" subtitle="Prioritized by dependency order and due date" />
          <ul className="divide-y divide-line border-t border-line">
            {deadlines.map((d) => {
              const map = stateMap[d.state] ?? stateMap.upcoming
              return (
                <li key={d.id} className="flex items-start gap-3 px-5 py-4">
                  <GlyphPlate tone={map.tone} size={36}>
                    <Flag size={16} />
                  </GlyphPlate>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-[14.5px] font-semibold leading-snug text-ink">{d.title}</p>
                      <StatusBadge status={map.badge} />
                    </div>
                    <p className="mt-1 text-[13px] text-muted">
                      {d.subject} · <span className="num">{d.dueLabel}</span>
                    </p>
                    <div className="mt-2">
                      <Pill tone={map.tone}>
                        {d.state === 'due'
                          ? `${d.daysLeft} days left`
                          : `in ${d.daysLeft} days`}
                      </Pill>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="mt-auto border-t border-line px-5 py-4">
            <p className="text-[13px] text-muted">
              Deadlines are read-only demo data — nothing is submitted from this screen.
            </p>
          </div>
        </Card>
      </div>

      {/* ── This week's focus ─────────────────────────────────── */}
      <section aria-labelledby="focus-heading">
        <h2 id="focus-heading" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
          This week’s focus
        </h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-5">
            <StatBlock
              label="Sessions planned"
              value={visible.length}
              sub={`${weekdayCount} weekday · ${weekendCount} weekend`}
              icon={<CalendarDays size={18} />}
              tone="blue"
            />
          </Card>
          <Card className="p-5">
            <StatBlock
              label="Hours planned"
              value={`${(totalMinutes / 60).toFixed(1)} h`}
              sub={`${totalMinutes} minutes scheduled`}
              icon={<Clock size={18} />}
            />
          </Card>
          <Card className="p-5">
            <StatBlock
              label="Subjects covered"
              value={coveredNames.length}
              sub={coveredNames.join(', ') || 'No subjects yet'}
              icon={<ListChecks size={18} />}
            />
          </Card>
          <Card className="p-5">
            <StatBlock
              label="Days on track"
              value={`${onTrack} / 7`}
              sub={`days at or above ${goal.minutesPerDay} min`}
              icon={<Target size={18} />}
              tone="success"
            />
          </Card>
        </div>
      </section>
    </div>
  )
}
