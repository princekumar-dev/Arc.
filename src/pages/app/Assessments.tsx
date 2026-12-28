import { useEffect, useState } from 'react'
import { ArrowRight, Award, Check, CheckCircle2, ListChecks, X, XCircle } from 'lucide-react'
import { Button, Card, GlyphPlate, PageHeader, Pill } from '../../components/ui'
import { ProgressRing } from '../../components/charts'
import { pastScores, upcomingQuiz } from '../../lib/data'

/**
 * The one question this preview actually ships. The remaining nine questions
 * live with the quiz backend, which is out of scope for this frontend build.
 */
const question = {
  prompt: 'What is the time complexity of inserting at the head of a singly linked list?',
  options: [
    { id: 'a', label: 'O(1) — constant time' },
    { id: 'b', label: 'O(log n) — logarithmic time' },
    { id: 'c', label: 'O(n) — linear time' },
    { id: 'd', label: 'O(n²) — quadratic time' },
  ],
  answer: 'a',
  explanation:
    'A head insert relinks exactly one pointer: the new node points at the current head, then the head variable is updated. The length of the list never enters the operation, so it stays constant time.',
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

  const [started, setStarted] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [noteShown, setNoteShown] = useState(false)

  const isCorrect = selected === question.answer

  return (
    <div className="space-y-6">
      <PageHeader title="Checks & Validation" description="Verify outputs, evaluate relevance, and review run checks" />

      {/* ── Upcoming quiz, expanding into the first question ──── */}
      <Card>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-4">
            <GlyphPlate tone="blue" size={38}>
              <ListChecks size={17} />
            </GlyphPlate>
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{upcomingQuiz.title}</h2>
              <p className="num mt-1.5 text-[13.5px] text-muted">{upcomingQuiz.meta}</p>
              <p className="mt-1.5 text-[13.5px] text-muted">{upcomingQuiz.generatedBy}</p>
            </div>
          </div>

          {started ? null : (
            <Button className="shrink-0" onClick={() => setStarted(true)}>
              Start Quiz
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          )}
        </div>

        {started ? (
          <div className="border-t border-line px-5 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="num text-[13px] text-ink">Question 1 of 10</p>
              <p className="num text-[12.5px] text-muted">{upcomingQuiz.meta}</p>
            </div>

            <h3 className="mt-4 text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-ink">
              {question.prompt}
            </h3>

            <fieldset className="mt-4">
              <legend className="sr-only">{question.prompt}</legend>
              <div className="space-y-2.5">
                {question.options.map((option) => {
                  const chosen = selected === option.id
                  const correct = option.id === question.answer
                  const rowClass = checked
                    ? correct
                      ? 'border-line bg-success-fill'
                      : chosen
                        ? 'border-line bg-danger-fill'
                        : 'border-line bg-surface'
                    : chosen
                      ? 'border-primary bg-primary-soft'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-soft'
                  return (
                    <label
                      key={option.id}
                      className={`flex items-center gap-3 rounded-control border px-4 py-3.5 transition-colors duration-150 ${
                        checked ? 'cursor-default' : 'cursor-pointer'
                      } ${rowClass}`}
                    >
                      <input
                        type="radio"
                        name="quiz-preview-q1"
                        value={option.id}
                        checked={chosen}
                        disabled={checked}
                        onChange={() => setSelected(option.id)}
                        className="h-4 w-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0 flex-1 text-[14.5px] text-ink">{option.label}</span>
                      {checked && correct ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-success">
                          <CheckCircle2 size={15} aria-hidden="true" />
                          Correct
                        </span>
                      ) : null}
                      {checked && chosen && !correct ? (
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-danger">
                          <XCircle size={15} aria-hidden="true" />
                          Your answer
                        </span>
                      ) : null}
                    </label>
                  )
                })}
              </div>
            </fieldset>

            {checked ? (
              <div className="mt-4 flex flex-col gap-3 rounded-control bg-surface-soft px-4 py-4 sm:flex-row sm:items-start sm:gap-4">
                <Pill tone={isCorrect ? 'success' : 'danger'} className="shrink-0 self-start whitespace-nowrap">
                  {isCorrect ? (
                    <>
                      <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                      Correct answer
                    </>
                  ) : (
                    <>
                      <X size={12} strokeWidth={2.5} aria-hidden="true" />
                      Not quite
                    </>
                  )}
                </Pill>
                <p className="min-w-0 text-[13.5px] leading-relaxed text-muted">{question.explanation}</p>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
              {checked ? (
                noteShown ? (
                  <p
                    role="status"
                    className="rounded-control bg-warning-fill px-3.5 py-2.5 text-[13px] font-medium text-warning"
                  >
                    Questions 2–10 are not included in this demo build — this preview stops after the first answer.
                  </p>
                ) : (
                  <Button onClick={() => setNoteShown(true)}>
                    Next question
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                )
              ) : (
                <>
                  <Button disabled={!selected} onClick={() => setChecked(true)}>
                    Check answer
                  </Button>
                  {selected ? null : (
                    <p className="text-[13px] text-muted">Select an option to enable Check answer.</p>
                  )}
                </>
              )}
            </div>
          </div>
        ) : null}
      </Card>

      {/* ── Past scores ───────────────────────────────────────── */}
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">Your Past Scores</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {pastScores.map((result) => (
            <Card key={result.id} className="p-5">
              <div className="flex items-center gap-5">
                <ProgressRing value={result.score} size={112} stroke={11} label="score">
                  <>
                    <span className="num text-[26px] leading-none tracking-[-0.02em] text-ink">{result.score}%</span>
                    <span className="mt-1.5 text-[11.5px] font-medium text-muted">score</span>
                  </>
                </ProgressRing>

                <div className="min-w-0">
                  <p className="text-[15px] font-semibold leading-snug text-ink">{result.title}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Pill tone={verdictTone(result.verdict)}>
                      {verdictIcon(result.verdict)}
                      {result.verdict}
                    </Pill>
                    <span className="num text-[12.5px] text-muted">{result.takenLabel}</span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
