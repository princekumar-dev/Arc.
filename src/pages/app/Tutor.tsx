import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  FileText,
  History,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { Button, Pill } from '../../components/ui'
import { documents, subjects, tutorSuggestions } from '../../lib/data'

interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  time: string
  code?: string
  savedToNotes?: boolean
}

interface Thread {
  id: string
  title: string
  subject: string
  group: 'Today' | 'Previous 7 days'
  messages: Message[]
}

const INITIAL_THREADS: Thread[] = [
  {
    id: 'th-bst',
    title: 'BST Inorder & Balance',
    subject: 'DSA',
    group: 'Today',
    messages: [
      {
        id: 'm1',
        role: 'user',
        time: '11:02',
        text: 'Why does an inorder traversal of a BST come out sorted?',
      },
      {
        id: 'm2',
        role: 'assistant',
        time: '11:02',
        text: 'Inorder visits left subtree → node → right subtree. In a Binary Search Tree every value in the left subtree is smaller and every value in the right subtree is larger, so each node is emitted after everything smaller and before everything larger — sorted by construction.',
      },
      {
        id: 'm3',
        role: 'user',
        time: '11:04',
        text: 'And if the tree is unbalanced?',
      },
      {
        id: 'm4',
        role: 'assistant',
        time: '11:04',
        text: 'The order is still sorted — balance only changes cost. A skewed tree degrades to O(n) per operation instead of O(log n), which is exactly why self-balancing trees like AVL and Red-Black exist.',
        code: `void inorder(Node* root) {
  if (!root) return;
  inorder(root->left);
  cout << root->val << " ";
  inorder(root->right);
}`,
      },
    ],
  },
  {
    id: 'th-dp',
    title: 'Dynamic Programming Basics',
    subject: 'DSA',
    group: 'Today',
    messages: [
      {
        id: 'd1',
        role: 'user',
        time: '09:18',
        text: 'Explain dynamic programming with a simple example.',
      },
      {
        id: 'd2',
        role: 'assistant',
        time: '09:18',
        text: 'Dynamic programming solves problems with overlapping subproblems by caching results instead of recomputing them. Fibonacci drops from O(2ⁿ) down to O(n) with memoisation.',
        code: `int fib(int n, vector<int>& memo) {
  if (n <= 1) return n;
  if (memo[n] != -1) return memo[n];
  return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
}`,
      },
    ],
  },
  {
    id: 'th-dbms',
    title: 'DBMS Normalization (3NF)',
    subject: 'DBMS',
    group: 'Previous 7 days',
    messages: [
      {
        id: 'b1',
        role: 'user',
        time: 'Dec 25',
        text: 'What is the quickest way to check if a table is in 3NF?',
      },
      {
        id: 'b2',
        role: 'assistant',
        time: 'Dec 25',
        text: 'Confirm it is already in 2NF, then check every non-prime attribute: none should depend transitively on a candidate key (no A → B → C where B is not a superkey).',
      },
    ],
  },
  {
    id: 'th-graph',
    title: 'Shortest Path: Dijkstra vs BFS',
    subject: 'DSA',
    group: 'Previous 7 days',
    messages: [
      {
        id: 'g1',
        role: 'user',
        time: 'Dec 22',
        text: 'When should I use BFS instead of Dijkstra?',
      },
      {
        id: 'g2',
        role: 'assistant',
        time: 'Dec 22',
        text: 'Use BFS when all edges have equal weight (unweighted graphs) — it runs in O(V + E). Switch to Dijkstra with a min-heap whenever edge weights differ and are non-negative.',
      },
    ],
  },
]

function makeSimulatedReply(prompt: string, subject: string): string {
  const lower = prompt.toLowerCase()
  if (lower.includes('simpler')) {
    return 'Think of it like looking up a word in a dictionary: each page check cuts the remaining words in half, so even a huge dictionary only takes a handful of steps.'
  }
  if (lower.includes('example')) {
    return 'Imagine inserting [40, 20, 60, 10, 30]. Reading left → root → right always outputs 10, 20, 30, 40, 60 in ascending order.'
  }
  if (lower.includes('practice') || lower.includes('problem')) {
    return `Here are 3 quick ${subject} practice prompts:\n1. Trace inorder traversal on a skewed tree.\n2. Identify the time complexity of finding the kth smallest node.\n3. Compare recursive vs iterative stack memory.`
  }
  return `Great question on ${subject}. In this frontend demo build replies are simulated locally — in the full product Arc grounds every step directly in your checked source notes and tracks mastery updates automatically.`
}

function nowLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function Tutor() {
  useEffect(() => {
    document.title = 'Agent Console — Arc'
  }, [])

  const [threads, setThreads] = useState<Thread[]>(INITIAL_THREADS)
  const [activeId, setActiveId] = useState<string>(INITIAL_THREADS[0].id)
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyDrawer, setHistoryDrawer] = useState(false)
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [activeSubject, setActiveSubject] = useState<string>('DSA')
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({
    d1: true,
    d2: false,
    d6: true,
  })
  const [exportNote, setExportNote] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const timerRef = useRef<number | null>(null)

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0]
  const savedNotesCount = threads.reduce(
    (sum, t) => sum + t.messages.filter((m) => m.savedToNotes).length,
    0,
  )

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [activeThread.id, activeThread.messages.length, thinking])

  function startNewChat() {
    const id = `th-${Date.now()}`
    const newThread: Thread = {
      id,
      title: 'New agent thread',
      subject: activeSubject,
      group: 'Today',
      messages: [],
    }
    setThreads((prev) => [newThread, ...prev])
    setActiveId(id)
    setHistoryDrawer(false)
    textareaRef.current?.focus()
  }

  function deleteThread(id: string) {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id)
      if (!next.length) {
        const fresh: Thread = {
          id: `th-${Date.now()}`,
          title: 'New agent thread',
          subject: activeSubject,
          group: 'Today',
          messages: [],
        }
        setActiveId(fresh.id)
        return [fresh]
      }
      if (activeId === id) setActiveId(next[0].id)
      return next
    })
  }

  function sendPrompt(textInput?: string) {
    const text = (textInput ?? draft).trim()
    if (!text || thinking) return

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      time: nowLabel(),
      text,
    }

    const threadId = activeThread.id
    const subj = activeThread.subject

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t
        const nextTitle =
          t.messages.length === 0
            ? text.slice(0, 34) + (text.length > 34 ? '…' : '')
            : t.title
        return { ...t, title: nextTitle, messages: [...t.messages, userMsg] }
      }),
    )

    if (!textInput) setDraft('')
    setThinking(true)

    timerRef.current = window.setTimeout(() => {
      const replyMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        time: nowLabel(),
        text: makeSimulatedReply(text, subj),
      }
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, messages: [...t.messages, replyMsg] } : t)),
      )
      setThinking(false)
    }, 850)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    sendPrompt()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendPrompt()
    }
  }

  function toggleSaveNote(msgId: string) {
    setThreads((prev) =>
      prev.map((t) =>
        t.id !== activeThread.id
          ? t
          : {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, savedToNotes: !m.savedToNotes } : m,
              ),
            },
      ),
    )
  }

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const filteredThreads = threads.filter((t) =>
    historyQuery.trim()
      ? t.title.toLowerCase().includes(historyQuery.trim().toLowerCase()) ||
        t.subject.toLowerCase().includes(historyQuery.trim().toLowerCase())
      : true,
  )

  const todayThreads = filteredThreads.filter((t) => t.group === 'Today')
  const olderThreads = filteredThreads.filter((t) => t.group === 'Previous 7 days')

  const historyPanel = (
    <div className="flex h-full flex-col bg-surface">
      <div className="border-b border-line p-3.5">
        <Button onClick={startNewChat} size="sm" className="w-full justify-center">
          <Plus size={15} aria-hidden="true" />
          New chat
        </Button>

        <div className="relative mt-3">
          <Search
            size={13.5}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder="Search history…"
            aria-label="Search chat history"
            className="h-8.5 w-full rounded-full border border-line bg-surface-elevated pl-8.5 pr-3 text-[12.5px] text-ink placeholder:text-muted/80 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        {[
          { label: 'Today', items: todayThreads },
          { label: 'Previous 7 days', items: olderThreads },
        ].map((group) =>
          group.items.length ? (
            <div key={group.label}>
              <p className="num mb-2 px-2 text-[10px] uppercase tracking-[0.1em] text-muted">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((t) => {
                  const isActive = t.id === activeThread.id
                  return (
                    <li key={t.id} className="group relative flex items-center">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(t.id)
                          setActiveSubject(t.subject)
                          setHistoryDrawer(false)
                        }}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-2 pr-8 text-left transition-colors ${
                          isActive
                            ? 'bg-primary-soft text-primary'
                            : 'text-ink/85 hover:bg-surface-soft'
                        }`}
                      >
                        <MessageSquare
                          size={14}
                          className={`shrink-0 ${isActive ? 'text-primary' : 'text-muted'}`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                          {t.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteThread(t.id)}
                        aria-label={`Delete ${t.title}`}
                        className="absolute right-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-muted opacity-0 transition-opacity hover:bg-danger-fill hover:text-danger group-hover:opacity-100"
                      >
                        <Trash2 size={12.5} aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null,
        )}

        {filteredThreads.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12.5px] text-muted">No matching chats.</p>
        ) : null}
      </div>

      <div className="border-t border-line px-3.5 py-3">
        <p className="num text-[10.5px] text-muted">
          {savedNotesCount} {savedNotesCount === 1 ? 'note' : 'notes'} saved in session
        </p>
      </div>
    </div>
  )

  return (
    <div className="relative flex h-[calc(100dvh-7.25rem)] min-h-[540px] w-full overflow-hidden rounded-card border border-line bg-surface shadow-card">
      {/* ── Desktop Left History Sidebar ──────────────────────── */}
      <aside className="hidden w-[250px] shrink-0 border-r border-line lg:block">
        {historyPanel}
      </aside>

      {/* ── Mobile History Drawer ─────────────────────────────── */}
      {historyDrawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-navy-deep/50 backdrop-blur-[2px]"
            aria-label="Close history"
            onClick={() => setHistoryDrawer(false)}
          />
          <div className="relative z-10 h-full w-[280px] shadow-lift">
            <button
              type="button"
              onClick={() => setHistoryDrawer(false)}
              aria-label="Close history drawer"
              className="absolute right-2 top-3 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-elevated text-muted"
            >
              <X size={15} />
            </button>
            {historyPanel}
          </div>
        </div>
      ) : null}

      {/* ── Center Chat Stage (fixed header + scroll thread + fixed composer) */}
      <section className="flex min-w-0 flex-1 flex-col bg-surface-elevated/40">
        {/* Top chat bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 py-3 backdrop-blur-md sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHistoryDrawer(true)}
              aria-label="Open chat history"
              className="inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-control border border-line bg-surface-elevated text-muted hover:text-ink lg:hidden"
            >
              <History size={16} />
            </button>
            <div className="min-w-0">
              <h1 className="font-editorial truncate text-[21px] leading-tight text-ink">
                {activeThread.title}
              </h1>
              <p className="num text-[10.5px] text-muted">
                Arc Tutor · grounded in{' '}
                {Object.values(checkedDocs).filter(Boolean).length} notes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Subject switcher */}
            <div className="hidden items-center gap-1 rounded-full border border-line bg-surface-elevated p-0.5 sm:flex">
              {subjects.map((sub) => {
                const active = activeSubject === sub.short
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubject(sub.short)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-muted hover:bg-surface-soft hover:text-ink'
                    }`}
                  >
                    {sub.short}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setExportNote('Exported run summary note.')
                window.setTimeout(() => setExportNote(null), 2200)
              }}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 text-[12px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <FileText size={13.5} aria-hidden="true" />
              <span className="hidden sm:inline">Save note</span>
            </button>
          </div>
        </header>

        {exportNote ? (
          <div
            role="status"
            className="shrink-0 border-b border-primary/20 bg-primary-soft px-5 py-2 text-[12.5px] font-medium text-primary"
          >
            {exportNote}
          </div>
        ) : null}

        {/* Scrollable message thread */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
          aria-live="polite"
        >
          {activeThread.messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-[600px] flex-col items-center justify-center text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-primary-soft text-primary">
                <Sparkles size={20} aria-hidden="true" />
              </span>
              <h2 className="font-editorial mt-4 text-[30px] font-normal leading-tight text-ink">
                What would you like to understand?
              </h2>
              <p className="mt-2 max-w-[44ch] text-[14px] leading-relaxed text-muted">
                Ask for step-by-step explanations, worked code examples, or quick practice questions
                from your indexed context sources.
              </p>
              <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
                {[
                  'Explain AVL tree rotations simply',
                  'Give me 3 linked list interview problems',
                  'Compare DFS vs BFS with time complexity',
                  'Summarize latest collected research papers',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendPrompt(prompt)}
                    className="cursor-pointer rounded-control border border-line bg-surface px-4 py-3 text-left text-[13px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[74ch] space-y-6">
              {activeThread.messages.map((m) => {
                const isUser = m.role === 'user'
                return (
                  <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div className={isUser ? 'max-w-[82%]' : 'w-full'}>
                      <div
                        className={`mb-1.5 flex items-center gap-2 ${
                          isUser ? 'justify-end' : ''
                        }`}
                      >
                        <span className="num text-[10.5px] uppercase tracking-[0.07em] text-muted">
                          {isUser ? 'You' : 'Arc Tutor'}
                        </span>
                        <span className="num text-[10.5px] text-muted/75">{m.time}</span>
                      </div>

                      <div
                        className={
                          isUser
                            ? 'rounded-2xl rounded-tr-sm bg-primary px-4.5 py-2.5 text-[14.5px] leading-relaxed text-on-primary shadow-[0_1px_3px_rgba(16,27,30,0.08)]'
                            : 'rounded-2xl border border-line bg-surface px-5 py-4 text-[14.5px] leading-[1.68] text-ink shadow-[0_1px_2px_rgba(16,27,30,0.03)]'
                        }
                      >
                        <p className="whitespace-pre-line">{m.text}</p>

                        {m.code ? (
                          <div className="mt-4 overflow-hidden rounded-control border border-navy-line bg-navy">
                            <div className="flex items-center justify-between border-b border-navy-line px-3.5 py-2">
                              <span className="num text-[10.5px] uppercase tracking-[0.06em] text-on-navy-muted">
                                code snippet
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(m.id, m.code ?? '')}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-navy-soft px-2.5 py-1 text-[11px] font-medium text-on-navy transition-colors hover:bg-primary"
                              >
                                {copiedId === m.id ? (
                                  <>
                                    <Check size={11} strokeWidth={2.5} aria-hidden="true" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy size={11} aria-hidden="true" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <pre className="num overflow-x-auto px-4 py-3.5 text-[12.5px] leading-relaxed text-on-navy">
                              <code>{m.code}</code>
                            </pre>
                          </div>
                        ) : null}

                        {!isUser ? (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                            <button
                              type="button"
                              onClick={() => toggleSaveNote(m.id)}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${
                                m.savedToNotes
                                  ? 'bg-success-fill text-success'
                                  : 'text-muted hover:bg-surface-soft hover:text-ink'
                              }`}
                            >
                              {m.savedToNotes ? (
                                <>
                                  <BookmarkCheck size={13} aria-hidden="true" />
                                  Saved to notes
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus size={13} aria-hidden="true" />
                                  Add to notes
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => sendPrompt('Explain that even simpler')}
                              className="cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-surface-soft hover:text-ink"
                            >
                              Explain simpler
                            </button>
                            <button
                              type="button"
                              onClick={() => sendPrompt('Show a concrete example')}
                              className="cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-surface-soft hover:text-ink"
                            >
                              Show example
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(`${m.id}-txt`, m.text)}
                              className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-surface-soft hover:text-ink"
                            >
                              {copiedId === `${m.id}-txt` ? (
                                <>
                                  <Check size={12} aria-hidden="true" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy size={12} aria-hidden="true" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )
              })}

              {thinking ? (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Fixed Bottom ChatGPT-style Composer Dock */}
        <div className="shrink-0 border-t border-line bg-surface px-4 pt-3 pb-3.5 sm:px-6">
          <div className="mx-auto max-w-[74ch]">
            {activeThread.messages.length > 0 ? (
              <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {tutorSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => sendPrompt(s)}
                    className="shrink-0 cursor-pointer rounded-full border border-line bg-surface-elevated px-3 py-1 text-[11.5px] font-medium text-muted transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            ) : null}

            <form
              onSubmit={onSubmit}
              className="flex items-end gap-2 rounded-2xl border border-line bg-surface-elevated p-2 pl-3 shadow-[0_2px_10px_rgba(16,27,30,0.04)] transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15"
            >
              <button
                type="button"
                aria-label="Attach context source"
                title="Indexed notes are toggled in the context panel"
                onClick={() =>
                  setExportNote('Attached active note: DSA_Notes.pdf (demo).')
                }
                className="mb-0.5 inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-soft hover:text-ink"
              >
                <Paperclip size={16} aria-hidden="true" />
              </button>

              <label htmlFor="tutor-chat-input" className="sr-only">
                Message Arc Tutor
              </label>
              <textarea
                id="tutor-chat-input"
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Ask anything about ${activeSubject}… (Enter to send)`}
                className="max-h-32 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-snug text-ink placeholder:text-muted/80 focus:outline-none"
              />

              <button
                type="submit"
                disabled={!draft.trim() || thinking}
                aria-label="Send message"
                className="mb-0.5 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary transition-all hover:bg-primary-press disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp size={17} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </form>

            <p className="num mt-2 text-center text-[10.5px] text-muted">
              Synthetic demo mode — replies run locally in your browser.
            </p>
          </div>
        </div>
      </section>

      {/* ── Right Context Rail (xl+ screens) ──────────────────── */}
      <aside className="hidden w-[264px] shrink-0 flex-col border-l border-line bg-surface p-4 xl:flex">
        <div className="flex items-center justify-between">
          <p className="text-[13.5px] font-semibold text-ink">Execution context</p>
          <Pill tone="blue">{activeSubject}</Pill>
        </div>

        <div className="mt-4 rounded-control border border-line bg-surface-soft/70 p-3.5">
          <p className="num text-[10px] uppercase tracking-[0.08em] text-muted">Linked goal</p>
          <p className="mt-1 text-[13.5px] font-semibold text-ink">Prepare for DSA Exam</p>
          <p className="mt-0.5 text-[12px] text-muted">Focus: Tree traversals</p>
        </div>

        <div className="mt-5 flex-1 overflow-y-auto">
          <p className="num mb-2.5 text-[10px] uppercase tracking-[0.08em] text-muted">
            Grounded notes
          </p>
          <ul className="space-y-2">
            {documents.slice(0, 3).map((doc) => {
              const checked = Boolean(checkedDocs[doc.id])
              return (
                <li key={doc.id}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-control border border-line bg-surface-elevated p-2.5 transition-colors hover:border-line-strong">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedDocs((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                      }
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-medium text-ink">
                        {doc.name}
                      </span>
                      <span className="num block text-[10.5px] text-muted">{doc.size}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="mt-4 border-t border-line pt-3.5">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="text-muted">Saved to notes</span>
            <span className="num font-semibold text-primary">{savedNotesCount}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12.5px]">
            <span className="text-muted">Messages in chat</span>
            <span className="num font-semibold text-ink">{activeThread.messages.length}</span>
          </div>
        </div>
      </aside>
    </div>
  )
}
