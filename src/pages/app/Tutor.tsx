import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowRight,
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  Copy,
  FileText,
  History,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  TerminalSquare,
  Trash2,
  TrendingUp,
  Workflow,
  X,
} from 'lucide-react'
import { Button, Pill } from '../../components/ui'
import { RichMessage } from '../../components/RichMessage'
import { LocalAccessBanner } from '../../components/LocalAccessBanner'
import { ArcThinkingState, StreamingRichMessage } from '../../components/ArcResponseMotion'
import { ConceptWhiteboard, type VisualStoryboard } from '../../components/ConceptWhiteboard'
import { exportMarkdownFile, exportStyledPdf } from '../../lib/pdfExport'
import { arcApi } from '../../lib/api'
import { tutorSuggestions } from '../../lib/data'

const consoleModes = [
  { id: 'chat', short: 'Chat', hint: 'Quick Q&A & local file help', icon: MessageSquare },
  { id: 'research', short: 'Research', hint: 'Deep analysis & multi-source synthesis', icon: Search },
  { id: 'plan', short: 'Plan', hint: 'Executable DAG steps, risks & code', icon: Workflow },
  { id: 'report', short: 'Report', hint: 'Structured PDF-ready briefing', icon: FileText },
]

const FREE_MODELS = [
  {
    id: 'openrouter/free',
    label: 'Auto Free',
    badge: 'Free',
    desc: 'Smart router · best available free model',
  },
  {
    id: 'openai/gpt-4o-mini',
    label: 'GPT-4o Mini',
    badge: 'Fast',
    desc: 'Fast, reliable · rich prose & coding',
  },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    label: 'Nemotron 3 Ultra',
    badge: 'Free',
    desc: 'Deep reasoning, planning & long context',
  },
  {
    id: 'google/gemma-4-31b-it:free',
    label: 'Gemma 4 31B',
    badge: 'Free',
    desc: 'Balanced all-rounder & clean coding',
  },
  {
    id: 'nvidia/nemotron-3.5-lightning:free',
    label: 'Nemotron Lightning',
    badge: 'Free',
    desc: 'Ultra-fast drafts & quick checks',
  },
] as const

const MODEL_STORAGE_KEY = 'arc-console-model'

interface ClaimGrounding {
  engine: string
  confidence: number
  sufficiency: number
  supportedCount: number
  partialCount: number
  unsupportedCount: number
  repairedCount: number
  wasRepaired: boolean
  totalClaims: number
  sources: { label: string; kind: string }[]
  claims: {
    text: string
    status: 'supported' | 'partial' | 'unsupported'
    score: number
    sourceLabel: string | null
  }[]
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  time: string
  code?: string
  savedToNotes?: boolean
  grounding?: ClaimGrounding | null
}

interface Thread {
  id: string
  title: string
  subject: string
  group: 'Today' | 'Previous 7 days'
  messages: Message[]
}

function nowLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/**
 * Detects replies cut off mid-sentence, mid-word, or inside an unclosed block
 * so Arc can surface a one-click "Continue" action.
 */
function isTruncatedReply(text: string): boolean {
  const s = String(text || '').trim()
  if (s.length < 180) return false
  // Unclosed fenced code block
  const fences = s.match(/```/g)
  if (fences && fences.length % 2 === 1) return true
  // Unclosed parenthesis or bracket on the last line
  const lastLine = s.split('\n').pop()?.trim() || ''
  if (!lastLine) return false
  const openParens = (lastLine.match(/\(/g) || []).length
  const closeParens = (lastLine.match(/\)/g) || []).length
  if (openParens > closeParens) return true
  const openBrackets = (lastLine.match(/\[/g) || []).length
  const closeBrackets = (lastLine.match(/\]/g) || []).length
  if (openBrackets > closeBrackets) return true
  // Ends abruptly without terminal punctuation (skip table rows & headings)
  if (!lastLine.startsWith('|') && !lastLine.startsWith('#') && !/[.!?:;)"'`\]}|]$/.test(lastLine)) {
    return true
  }
  return false
}

/**
 * Only show the Whiteboard "Visualize" action when a message actually
 * contains visualizable structure (code, math, multi-step workflow,
 * architecture, algorithm, timeline, or comparison).
 */
function canVisualizeMessage(text: string): boolean {
  const s = String(text || '')
  if (s.length < 120) return false
  if (/```/.test(s)) return true
  if (/\\\[|\\\(|\\int|\\frac|\\sqrt|O\(n/.test(s)) return true
  const numberedSteps = s.match(/^\s*\d+\.\s+/gm)
  if (numberedSteps && numberedSteps.length >= 2) return true
  const hits = s.match(
    /\b(workflow|pipeline|architecture|algorithm|step|stage|phase|flowchart|diagram|timeline|lifecycle|dag|dependency|checkpoint|retry|backoff|recursion|loop|stack|queue|heap|cache|memory|database|endpoint|compare|comparison|trade-?off|integral|derivative|equation|complexity|execution)\b/gi,
  )
  return Boolean(hits && new Set(hits.map((h) => h.toLowerCase())).size >= 2)
}

export default function Tutor() {
  useEffect(() => {
    document.title = 'Agent Console — Arc'
  }, [])

  const [threads, setThreads] = useState<Thread[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyDrawer, setHistoryDrawer] = useState(false)
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [activeSubject, setActiveSubject] = useState<string>('General')
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(MODEL_STORAGE_KEY)
      if (saved && FREE_MODELS.some((m) => m.id === saved)) return saved
    } catch {
      // ignore storage errors
    }
    return FREE_MODELS[0].id
  })
  const [modelOpen, setModelOpen] = useState(false)
  const modelRef = useRef<HTMLDivElement>(null)
  const [checkedDocs] = useState<Record<string, boolean>>({})

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) {
        setModelOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  const activeModelMeta =
    FREE_MODELS.find((m) => m.id === selectedModel) ?? FREE_MODELS[0]
  const [exportNote, setExportNote] = useState<string | null>(null)
  const [continuingId, setContinuingId] = useState<string | null>(null)
  const [localAccessStatus, setLocalAccessStatus] = useState<'loading' | 'unset' | 'granted' | 'denied'>('loading')
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)
  const [privacyInfo, setPrivacyInfo] = useState<{
    status: 'unset' | 'granted' | 'denied'
    learnedCount: number
    folders: string[]
    lastLearnedAt: string | null
  }>({ status: 'unset', learnedCount: 0, folders: [], lastLearnedAt: null })
  const [uploadedSources, setUploadedSources] = useState<{ _id: string; name: string; kind?: string }[]>([])

  function refreshContextSidebar() {
    arcApi.arcTools
      .privacy()
      .then((res) => {
        const la = res?.localAccess
        if (la) {
          setLocalAccessStatus(la.status)
          const enabled = Object.entries(la.folders || {})
            .filter(([, on]) => Boolean(on))
            .map(([k]) => k.charAt(0).toUpperCase() + k.slice(1))
          setPrivacyInfo({
            status: la.status,
            learnedCount: la.learnedCount || 0,
            folders: la.status === 'granted' ? enabled : [],
            lastLearnedAt: la.lastLearnedAt || null,
          })
        }
      })
      .catch(() => setLocalAccessStatus('denied'))

    arcApi.documents
      .list()
      .then((res) => {
        const list = (res as { documents?: { _id: string; name: string; kind?: string }[] })?.documents
        setUploadedSources(Array.isArray(list) ? list : [])
      })
      .catch(() => { })
  }

  useEffect(() => {
    refreshContextSidebar()
  }, [])
  const [trendingItems, setTrendingItems] = useState<
    { tag: string; label: string; prompt: string }[]
  >([])
  const [trendingSource, setTrendingSource] = useState<'live' | 'daily'>('daily')
  const [loadingTrending, setLoadingTrending] = useState(false)
  const [smartFollowUps, setSmartFollowUps] = useState<string[]>([])
  const [loadingFollowUps, setLoadingFollowUps] = useState(false)
  const [visuals, setVisuals] = useState<Record<string, VisualStoryboard>>({})
  const [visualLoading, setVisualLoading] = useState<Record<string, boolean>>({})
  const [visualOpen, setVisualOpen] = useState<Record<string, boolean>>({})
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null)

  async function openVisual(msgId: string, text: string) {
    if (visualOpen[msgId]) {
      setVisualOpen((prev) => ({ ...prev, [msgId]: false }))
      return
    }
    setVisualOpen((prev) => ({ ...prev, [msgId]: true }))
    if (visuals[msgId]) return
    setVisualLoading((prev) => ({ ...prev, [msgId]: true }))
    try {
      const res = await arcApi.tutor.visualize({
        text,
        subject: activeSubject,
        model: selectedModel,
      })
      setVisuals((prev) => ({ ...prev, [msgId]: res }))
    } catch {
      setVisualOpen((prev) => ({ ...prev, [msgId]: false }))
    } finally {
      setVisualLoading((prev) => ({ ...prev, [msgId]: false }))
    }
  }

  function shuffleFallback() {
    const pool = [...tutorSuggestions].sort(() => Math.random() - 0.5).slice(0, 4)
    setTrendingItems(pool.map((p) => ({ tag: 'Suggested', label: p, prompt: p })))
    setTrendingSource('daily')
  }

  async function loadTrending() {
    setLoadingTrending(true)
    try {
      const res = await arcApi.tutor.trending()
      if (Array.isArray(res?.items) && res.items.length > 0) {
        setTrendingItems(res.items.slice(0, 4))
        setTrendingSource(res.source === 'live' ? 'live' : 'daily')
        return
      }
      shuffleFallback()
    } catch {
      shuffleFallback()
    } finally {
      setLoadingTrending(false)
    }
  }

  useEffect(() => {
    loadTrending()
  }, [])

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [attachments, setAttachments] = useState<
    { id: string; name: string; size: number; content: string; uploaded?: boolean }[]
  >([])

  async function handleFileSelect(files: FileList | null) {
    if (!files || files.length === 0) return
    const next: { id: string; name: string; size: number; content: string; uploaded?: boolean }[] = []
    for (const file of Array.from(files).slice(0, 4)) {
      const isTextLike =
        file.type.startsWith('text/') ||
        /\.(txt|md|json|csv|py|js|ts|tsx|jsx|html|css|log|xml|yaml|yml|sql)$/i.test(file.name)
      if (isTextLike) {
        try {
          const content = (await file.text()).slice(0, 12000)
          next.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            size: file.size,
            content,
          })
        } catch {
          setExportNote(`Could not read ${file.name}.`)
        }
      } else {
        // Upload binary/PDF to Sources & Context backend
        try {
          const fd = new FormData()
          fd.append('file', file)
          fd.append('category', 'context')
          await arcApi.documents.upload(fd)
          next.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            size: file.size,
            content: `[Uploaded source file: ${file.name} (${Math.round(file.size / 1024)} KB)]`,
            uploaded: true,
          })
          setExportNote(`Uploaded "${file.name}" to Sources & Context.`)
          window.setTimeout(() => setExportNote(null), 2500)
        } catch {
          setExportNote(`Could not upload ${file.name}.`)
          window.setTimeout(() => setExportNote(null), 2500)
        }
      }
    }
    if (next.length > 0) setAttachments((prev) => [...prev, ...next].slice(0, 4))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function mapThread(raw: any): Thread {
    return {
      id: raw._id || raw.id,
      title: raw.title || 'New agent thread',
      subject: !raw.subject || raw.subject === 'DSA' ? 'General' : raw.subject,
      group: raw.group || 'Today',
      messages: (raw.messages || []).map((m: any) => ({
        id: m._id || m.id || `m-${Math.random()}`,
        role: m.role,
        text: m.text,
        time: m.time || nowLabel(),
        code: m.code || undefined,
        savedToNotes: Boolean(m.savedToNotes),
        grounding: m.grounding || null,
      })),
    }
  }

  useEffect(() => {
    let cancelled = false
    arcApi.tutor
      .threads()
      .then((res: any) => {
        if (cancelled) return
        const list = Array.isArray(res?.threads) ? res.threads.map(mapThread) : []
        if (list.length > 0) {
          setThreads(list)
          setActiveId(list[0].id)
          setActiveSubject(list[0].subject)
        }
      })
      .catch(() => { })
    return () => {
      cancelled = true
    }
  }, [])

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0] ?? {
    id: 'loading',
    title: 'New agent thread',
    subject: activeSubject,
    group: 'Today' as const,
    messages: [],
  }
  const savedNotesCount = threads.reduce(
    (sum, t) => sum + t.messages.filter((m) => m.savedToNotes).length,
    0,
  )

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [activeThread.id, activeThread.messages.length, thinking])

  // Fetch AI context-aware next-step follow-up suggestions whenever the conversation updates
  const lastMsgKey =
    activeThread.messages.length > 0
      ? `${activeThread.id}:${activeThread.messages[activeThread.messages.length - 1].id}`
      : ''

  useEffect(() => {
    if (!lastMsgKey || activeThread.messages.length === 0 || thinking) return
    let cancelled = false
    setLoadingFollowUps(true)
    arcApi.tutor
      .suggestions({
        messages: activeThread.messages.slice(-4).map((m) => ({
          role: m.role,
          text: m.text,
        })),
        subject: activeSubject,
        model: selectedModel,
      })
      .then((res) => {
        if (!cancelled && Array.isArray(res?.suggestions) && res.suggestions.length > 0) {
          setSmartFollowUps(res.suggestions.slice(0, 3))
        }
      })
      .catch(() => {
        if (!cancelled) setSmartFollowUps([])
      })
      .finally(() => {
        if (!cancelled) setLoadingFollowUps(false)
      })
    return () => {
      cancelled = true
    }
  }, [lastMsgKey, activeSubject, selectedModel, thinking])

  async function startNewChat() {
    try {
      const created: any = await arcApi.tutor.createThread({
        title: 'New agent thread',
        subject: activeSubject,
      })
      const newThread = mapThread(created)
      setThreads((prev) => [newThread, ...prev])
      setActiveId(newThread.id)
      setHistoryDrawer(false)
      textareaRef.current?.focus()
    } catch {
      setExportNote('Could not create a new chat thread. Check that the backend is running.')
    }
  }

  async function deleteThread(id: string) {
    try {
      await arcApi.tutor.deleteThread(id)
    } catch {
      // ignore if already removed
    }
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id)
      if (!next.length) {
        void startNewChat()
        return []
      }
      if (activeId === id) setActiveId(next[0].id)
      return next
    })
  }

  async function sendPrompt(textInput?: string) {
    const rawText = (textInput ?? draft).trim()
    if ((!rawText && attachments.length === 0) || thinking) return

    const attachedSnapshot = [...attachments]
    const attachmentBlock =
      attachedSnapshot.length > 0
        ? attachedSnapshot
          .map(
            (a) =>
              `\n\n[Attached file: ${a.name}]\n\`\`\`\n${a.content}\n\`\`\``,
          )
          .join('')
        : ''
    const displayText =
      rawText || `Attached: ${attachedSnapshot.map((a) => a.name).join(', ')}`
    const text = rawText ? `${rawText}${attachmentBlock}` : `Analyze the attached file(s):${attachmentBlock}`

    let threadId = activeThread.id
    if (threadId === 'loading') {
      try {
        const created: any = await arcApi.tutor.createThread({
          title: text.slice(0, 34),
          subject: activeSubject,
        })
        const t = mapThread(created)
        setThreads([t])
        setActiveId(t.id)
        threadId = t.id
      } catch {
        setExportNote('Could not reach the Arc API.')
        return
      }
    }

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      time: nowLabel(),
      text: displayText,
    }

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t
        const nextTitle =
          t.messages.length === 0
            ? displayText.slice(0, 34) + (displayText.length > 34 ? '…' : '')
            : t.title
        return { ...t, title: nextTitle, messages: [...t.messages, userMsg] }
      }),
    )

    if (!textInput) setDraft('')
    setAttachments([])
    setThinking(true)
    setExportNote(null)

    try {
      const res: any = await arcApi.tutor.sendMessage(threadId, text, selectedModel, activeSubject)
      const updated = mapThread(res?.thread || res)
      const lastAssistant = [...updated.messages].reverse().find((m) => m.role === 'assistant')
      if (lastAssistant) setStreamingMsgId(lastAssistant.id)
      setThreads((prev) => prev.map((t) => (t.id === threadId ? updated : t)))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to get AI reply.'
      setExportNote(msg)
      // Remove orphaned optimistic user bubble and restore draft for easy retry
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, messages: t.messages.filter((m) => m.id !== userMsg.id) }
            : t,
        ),
      )
      setDraft(text)
    } finally {
      setThinking(false)
    }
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

  async function toggleSaveNote(msgId: string) {
    const threadId = activeThread.id
    if (!threadId || threadId === 'loading') return
    const targetMsg = activeThread.messages.find((m) => m.id === msgId)
    const nextSaved = !targetMsg?.savedToNotes

    // Optimistic UI update
    setThreads((prev) =>
      prev.map((t) =>
        t.id !== threadId
          ? t
          : {
            ...t,
            messages: t.messages.map((m) =>
              m.id === msgId ? { ...m, savedToNotes: nextSaved } : m,
            ),
          },
      ),
    )

    try {
      await arcApi.tutor.toggleSaveNote(threadId, msgId)
      setExportNote(nextSaved ? 'Saved to session notes.' : 'Removed from session notes.')
      window.setTimeout(() => setExportNote(null), 2000)
    } catch {
      // Revert optimistic toggle if backend fails
      setThreads((prev) =>
        prev.map((t) =>
          t.id !== threadId
            ? t
            : {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, savedToNotes: !nextSaved } : m,
              ),
            },
        ),
      )
      setExportNote('Could not save note — please try again.')
      window.setTimeout(() => setExportNote(null), 2500)
    }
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

  const filteredThreads = threads.filter((t) => {
    if (t.messages.length === 0) return false
    return historyQuery.trim()
      ? t.title.toLowerCase().includes(historyQuery.trim().toLowerCase()) ||
      t.subject.toLowerCase().includes(historyQuery.trim().toLowerCase())
      : true
  })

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
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-2 pr-8 text-left transition-colors ${isActive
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
      {/* â”€â”€ Desktop Left History Sidebar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <aside className="hidden w-[250px] shrink-0 border-r border-line lg:block">
        {historyPanel}
      </aside>

      {/* â”€â”€ Mobile History Drawer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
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

      {/* â”€â”€ Center Chat Stage (fixed header + scroll thread + fixed composer) */}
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
                Arc Console · grounded in{' '}
                {Object.values(checkedDocs).filter(Boolean).length} sources
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Arc agent mode switcher */}
            <div className="hidden items-center gap-0.5 rounded-full border border-line bg-surface-elevated p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:flex">
              {consoleModes.map((sub) => {
                const Icon = sub.icon
                const active =
                  activeSubject === sub.short ||
                  (sub.short === 'Chat' && activeSubject === 'General') ||
                  (sub.short === 'Plan' && activeSubject === 'Ops') ||
                  (sub.short === 'Report' && activeSubject === 'Reports')
                return (
                  <button
                    key={sub.id}
                    type="button"
                    title={sub.hint}
                    onClick={() => setActiveSubject(sub.short)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium transition-all ${
                      active
                        ? 'bg-primary text-on-primary shadow-[0_2px_8px_-2px_color-mix(in_srgb,var(--color-primary)_55%,transparent)]'
                        : 'text-muted hover:bg-surface-soft hover:text-ink'
                    }`}
                  >
                    <Icon size={12} strokeWidth={active ? 2.2 : 1.9} aria-hidden="true" />
                    {sub.short}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const md = activeThread.messages
                  .map((m) => `## ${m.role === 'user' ? 'You' : 'Arc Console'} (${m.time})\n\n${m.text}`)
                  .join('\n\n---\n\n')
                if (!md.trim()) {
                  setExportNote('Start a conversation first to export a note.')
                  window.setTimeout(() => setExportNote(null), 2200)
                  return
                }
                exportMarkdownFile(activeThread.title, md)
                setExportNote(`Downloaded "${activeThread.title}.md"`)
                window.setTimeout(() => setExportNote(null), 2500)
              }}
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 text-[12px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              <FileText size={13.5} aria-hidden="true" />
              <span className="hidden sm:inline">Export</span>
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

        {/* Centered floating privacy permission modal with blurred backdrop */}
        {localAccessStatus === 'unset' || showPrivacyModal ? (
          <LocalAccessBanner
            variant="modal"
            onDismiss={() => {
              setShowPrivacyModal(false)
              if (localAccessStatus === 'unset') setLocalAccessStatus('denied')
            }}
            onResolved={(status, count) => {
              setShowPrivacyModal(false)
              setLocalAccessStatus(status)
              refreshContextSidebar()
              setExportNote(
                status === 'granted'
                  ? `Local file learning enabled (${count || 0} items indexed).`
                  : 'Workspace-only mode enabled. Change anytime in Settings → Privacy & Files.',
              )
              window.setTimeout(() => setExportNote(null), 4000)
            }}
          />
        ) : null}

        {/* Scrollable message thread */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-6 sm:px-6"
          aria-live="polite"
        >
          {activeThread.messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-[620px] flex-col items-center justify-center text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary-soft text-primary shadow-sm">
                <TerminalSquare size={22} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <h2 className="font-editorial mt-4 text-[30px] font-normal leading-tight text-ink">
                What should we explore or automate?
              </h2>
              <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-muted">
                Ask for step-by-step execution plans, runnable Python traces, or research summaries
                grounded in your context sources.
              </p>

              <div className="mt-6 flex w-full items-center justify-between px-1">
                <span className="num inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                  <TrendingUp size={12} className="text-primary" aria-hidden="true" />
                  {trendingSource === 'live' ? 'Trending today' : 'Daily suggestions'}
                </span>
                <button
                  type="button"
                  onClick={loadTrending}
                  disabled={loadingTrending}
                  className="num inline-flex cursor-pointer items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[10.5px] font-medium text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                >
                  <RefreshCw
                    size={11}
                    className={loadingTrending ? 'animate-spin' : ''}
                    aria-hidden="true"
                  />
                  Shuffle
                </button>
              </div>

              <div className="mt-2.5 grid w-full gap-2.5 sm:grid-cols-2">
                {trendingItems.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => sendPrompt(item.prompt)}
                    className="group flex cursor-pointer flex-col items-start gap-1 rounded-control border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
                  >
                    <span className="num rounded-full border border-primary/20 bg-primary-soft/70 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-primary">
                      {item.tag}
                    </span>
                    <span className="text-[13px] font-medium leading-snug text-ink">
                      {item.label}
                    </span>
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
                        className={`mb-1.5 flex items-center gap-2 ${isUser ? 'justify-end' : ''
                          }`}
                      >
                        <span className="num text-[10.5px] uppercase tracking-[0.07em] text-muted">
                          {isUser ? 'You' : 'Arc Console'}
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
                        {isUser ? (
                          <p className="whitespace-pre-line">{m.text}</p>
                        ) : streamingMsgId === m.id ? (
                          <StreamingRichMessage
                            content={m.text}
                            onProgress={() => {
                              const el = scrollRef.current
                              if (el) el.scrollTop = el.scrollHeight
                            }}
                            onDone={() =>
                              setStreamingMsgId((cur) => (cur === m.id ? null : cur))
                            }
                          />
                        ) : (
                          <RichMessage content={m.text} />
                        )}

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

                        {!isUser && streamingMsgId !== m.id ? (
                          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                            {isTruncatedReply(m.text) ? (
                              <button
                                type="button"
                                disabled={thinking || continuingId === m.id}
                                onClick={async () => {
                                  if (!activeThread?.id || activeThread.id === 'loading') return
                                  setContinuingId(m.id)
                                  try {
                                    const res = (await arcApi.tutor.continueMessage(
                                      activeThread.id,
                                      m.id,
                                      selectedModel,
                                    )) as { thread?: any }
                                    if (res?.thread) {
                                      const mapped = mapThread(res.thread)
                                      setThreads((prev) =>
                                        prev.map((t) => (t.id === mapped.id ? mapped : t)),
                                      )
                                    }
                                  } catch {
                                    setExportNote('Could not continue response — try again.')
                                    window.setTimeout(() => setExportNote(null), 2500)
                                  } finally {
                                    setContinuingId(null)
                                  }
                                }}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/35 bg-primary-soft px-3 py-1 text-[12px] font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary disabled:opacity-60"
                              >
                                {continuingId === m.id ? (
                                  <RefreshCw size={12.5} className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <ArrowRight size={12.5} aria-hidden="true" />
                                )}
                                {continuingId === m.id ? 'Continuing…' : 'Continue'}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => toggleSaveNote(m.id)}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${m.savedToNotes
                                ? 'bg-success-fill text-success'
                                : 'text-muted hover:bg-surface-soft hover:text-ink'
                                }`}
                            >
                              {m.savedToNotes ? (
                                <>
                                  <BookmarkCheck size={13} aria-hidden="true" />
                                  Saved
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus size={13} aria-hidden="true" />
                                  Save
                                </>
                              )}
                            </button>
                            {canVisualizeMessage(m.text) ? (
                              <button
                                type="button"
                                onClick={() => openVisual(m.id, m.text)}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${visualOpen[m.id]
                                  ? 'bg-primary-soft text-primary'
                                  : 'text-muted hover:bg-surface-soft hover:text-ink'
                                  }`}
                              >
                                <Workflow size={13} aria-hidden="true" />
                                {visualOpen[m.id] ? 'Hide whiteboard' : 'Visualize'}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                const accent =
                                  getComputedStyle(document.documentElement)
                                    .getPropertyValue('--color-primary')
                                    .trim() || '#0f6a6c'
                                const headingMatch = m.text.match(/^#{1,3}\s+(.+)$/m)
                                const docTitle = headingMatch
                                  ? headingMatch[1].replace(/\*\*/g, '').trim()
                                  : activeThread.title
                                const ok = exportStyledPdf(docTitle, m.text, accent)
                                setExportNote(
                                  ok
                                    ? 'Opened styled PDF preview — choose "Save as PDF".'
                                    : 'Pop-up blocked — allow pop-ups to export the styled PDF.',
                                )
                                window.setTimeout(() => setExportNote(null), 3000)
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft/60 px-2.5 py-1 text-[12px] font-medium text-primary transition-colors hover:bg-primary hover:text-on-primary"
                            >
                              <FileText size={12.5} aria-hidden="true" />
                              PDF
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

                        {!isUser && visualOpen[m.id] ? (
                          <div
                            className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-deep/65 p-3 backdrop-blur-sm sm:p-6"
                            role="dialog"
                            aria-modal="true"
                            aria-label="Visual Whiteboard"
                            onClick={() =>
                              setVisualOpen((prev) => ({ ...prev, [m.id]: false }))
                            }
                          >
                            <div
                              className="w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ConceptWhiteboard
                                data={visuals[m.id] ?? null}
                                loading={Boolean(visualLoading[m.id])}
                                onClose={() =>
                                  setVisualOpen((prev) => ({ ...prev, [m.id]: false }))
                                }
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )
              })}

              {thinking ? (
                <div className="flex justify-start">
                  <div className="w-full max-w-[360px]">
                    <ArcThinkingState />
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
              <div className="mb-2.5 flex flex-wrap items-center gap-1.5 pb-0.5">
                {(smartFollowUps.length > 0 ? smartFollowUps : tutorSuggestions.slice(0, 3)).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => sendPrompt(s)}
                      className={`max-w-full cursor-pointer truncate rounded-full border border-line bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-muted transition-all hover:border-primary/40 hover:bg-primary-soft hover:text-primary ${loadingFollowUps ? 'opacity-60' : 'opacity-100'
                        }`}
                    >
                      {s}
                    </button>
                  ),
                )}
              </div>
            ) : null}

            {attachments.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-2.5 py-1 text-[11px] font-medium text-primary"
                  >
                    <FileText size={12} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{att.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${att.name}`}
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      className="ml-0.5 cursor-pointer rounded-full p-0.5 hover:bg-primary/15"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <form
              onSubmit={onSubmit}
              className="flex items-end gap-2 rounded-2xl border border-line bg-surface-elevated p-2 pl-3 shadow-[0_2px_10px_rgba(16,27,30,0.04)] transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".txt,.md,.json,.csv,.py,.js,.ts,.tsx,.jsx,.html,.css,.log,.xml,.yaml,.yml,.sql,.pdf"
                className="sr-only"
                onChange={(e) => handleFileSelect(e.target.files)}
              />
              <button
                type="button"
                aria-label="Attach file"
                title="Attach code, text, CSV, JSON, Markdown, or PDF"
                onClick={() => fileInputRef.current?.click()}
                className="mb-0.5 inline-flex h-8.5 w-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-soft hover:text-ink"
              >
                <Paperclip size={16} aria-hidden="true" />
              </button>

              <label htmlFor="tutor-chat-input" className="sr-only">
                Message Arc Console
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

              {/* ChatGPT-style free model selector */}
              <div ref={modelRef} className="relative mb-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setModelOpen((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={modelOpen}
                  title="Choose model"
                  className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink transition-colors hover:border-primary/40 hover:bg-primary-soft/60"
                >
                  <span className="max-w-[110px] truncate">{activeModelMeta.label}</span>
                  <ChevronDown
                    size={12.5}
                    className={`text-muted transition-transform duration-150 ${modelOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {modelOpen ? (
                  <div
                    role="listbox"
                    aria-label="Select AI model"
                    className="absolute bottom-[calc(100%+10px)] right-0 z-30 w-[264px] overflow-hidden rounded-xl border border-line bg-surface-elevated p-1.5 shadow-lift"
                  >
                    <p className="num px-2.5 py-1.5 text-[9.5px] uppercase tracking-[0.1em] text-muted">
                      OpenRouter · Models
                    </p>
                    <div className="space-y-0.5">
                      {FREE_MODELS.map((m) => {
                        const selected = m.id === selectedModel
                        return (
                          <button
                            key={m.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setSelectedModel(m.id)
                              setModelOpen(false)
                              try {
                                window.localStorage.setItem(MODEL_STORAGE_KEY, m.id)
                              } catch {
                                // ignore storage errors
                              }
                            }}
                            className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${selected ? 'bg-primary-soft text-ink' : 'hover:bg-surface-soft text-ink'
                              }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[12.5px] font-semibold">
                                  {m.label}
                                </span>
                                <span
                                  className={`num rounded-full px-1.5 py-[1px] text-[9px] font-semibold uppercase ${m.badge === 'Free'
                                    ? 'bg-success-fill text-success'
                                    : 'bg-primary-soft text-primary'
                                    }`}
                                >
                                  {m.badge}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-muted">
                                {m.desc}
                              </p>
                            </div>
                            {selected ? (
                              <Check size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
              </div>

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

            </p>
          </div>
        </div>
      </section>

      {/* â”€â”€ Right Context Rail (xl+ screens) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <aside className="hidden w-[264px] shrink-0 flex-col border-l border-line bg-surface p-4 xl:flex">
        <div className="flex items-center justify-between">
          <p className="text-[13.5px] font-semibold text-ink">Execution context</p>
          <Pill tone="blue">{activeSubject}</Pill>
        </div>

        <div className="mt-5 flex-1 space-y-5 overflow-y-auto">
          {/* Live Grounding Confidence — scoped strictly to the latest turn */}
          {(() => {
            const recentMsgs = activeThread.messages.slice(-2)
            const referencedFiles = Array.from(
              new Set(
                recentMsgs.flatMap((m) => {
                  const matches = String(m.text || '').match(
                    /[A-Za-z0-9_\-. ]+\.(?:pdf|md|txt|json|csv|py|js|ts|tsx|zip|docx|xlsx|pptx)/gi,
                  )
                  return matches
                    ? matches.map((s) => s.trim()).filter((s) => s.length >= 5 && s.length <= 64)
                    : []
                }),
              ),
            ).slice(0, 4)

            const latestGrounding =
              [...activeThread.messages]
                .reverse()
                .find((m) => m.role === 'assistant' && m.grounding)?.grounding || null

            const usedSources = latestGrounding?.sources ?? []

            const hasLocal = privacyInfo.status === 'granted' && privacyInfo.folders.length > 0
            const hasUploaded = uploadedSources.length > 0
            const hasFileRef = referencedFiles.length > 0
            const confidence = latestGrounding
              ? latestGrounding.confidence
              : hasLocal && hasFileRef
                ? 92
                : hasLocal || hasUploaded
                  ? 78
                  : hasFileRef
                    ? 62
                    : 48
            const confLabel = latestGrounding
              ? latestGrounding.wasRepaired
                ? `HealGen · repaired ${latestGrounding.repairedCount} claim${latestGrounding.repairedCount === 1 ? '' : 's'}`
                : latestGrounding.confidence >= 80
                  ? 'HealGen · high evidence support'
                  : latestGrounding.confidence >= 55
                    ? 'HealGen · partial support'
                    : 'HealGen · low local evidence'
              : confidence >= 85
                ? 'High · grounded'
                : confidence >= 70
                  ? 'Good · live folders'
                  : confidence >= 55
                    ? 'Moderate · partial'
                    : 'General · model + web'

            return (
              <>
                <div className="rounded-control border border-line bg-surface-elevated p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="num text-[10px] uppercase tracking-[0.08em] text-muted">
                      {latestGrounding ? 'HealGen confidence' : 'Confidence'}
                    </p>
                    <span className="num text-[11px] font-semibold text-primary">
                      {confidence}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-strong">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500"
                      style={{ width: `${confidence}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted">{confLabel}</p>

                  {latestGrounding && latestGrounding.totalClaims > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-1 border-t border-line/70 pt-2">
                      <span className="num rounded-full bg-success-fill px-2 py-0.5 text-[9.5px] font-semibold text-success">
                        {latestGrounding.supportedCount} supported
                      </span>
                      {latestGrounding.partialCount > 0 ? (
                        <span className="num rounded-full bg-warning-fill px-2 py-0.5 text-[9.5px] font-semibold text-warning">
                          {latestGrounding.partialCount} partial
                        </span>
                      ) : null}
                      {latestGrounding.unsupportedCount > 0 ? (
                        <span className="num rounded-full bg-danger-fill px-2 py-0.5 text-[9.5px] font-semibold text-danger">
                          {latestGrounding.unsupportedCount} unverified
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {latestGrounding && latestGrounding.claims.length > 0 ? (
                  <div>
                    <p className="num mb-2 text-[10px] uppercase tracking-[0.08em] text-muted">
                      Claim verification
                    </p>
                    <ul className="space-y-1.5">
                      {latestGrounding.claims.slice(0, 5).map((cl, idx) => {
                        const dotCls =
                          cl.status === 'supported'
                            ? 'bg-success'
                            : cl.status === 'partial'
                              ? 'bg-warning'
                              : 'bg-danger'
                        return (
                          <li
                            key={idx}
                            className="rounded-control border border-line bg-surface-elevated p-2 text-[11px]"
                          >
                            <div className="flex items-start gap-1.5">
                              <span
                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dotCls}`}
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2 leading-snug text-ink/90">
                                {cl.text.replace(/\*\*/g, '').replace(/`/g, '').replace(/(^|\s)\*(?=\S)|(?<=\S)\*(?=\s|$|[.,:;!?])/g, '$1').trim()}
                              </span>
                            </div>
                            <div className="num mt-1 flex items-center justify-between pl-3 text-[9.5px] text-muted">
                              <span className="truncate">{cl.sourceLabel || 'General model'}</span>
                              <span>{cl.score}%</span>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ) : null}

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="num text-[10px] uppercase tracking-[0.08em] text-muted">
                      Grounded sources
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowPrivacyModal(true)}
                      className="num cursor-pointer text-[10px] font-semibold text-primary hover:underline"
                    >
                      {hasLocal ? 'Manage' : 'Allow'}
                    </button>
                  </div>

                  {!hasLocal && !hasUploaded && !hasFileRef ? (
                    <p className="rounded-control border border-dashed border-line bg-surface-elevated p-3 text-[12px] leading-relaxed text-muted">
                      No local sources active yet. Click{' '}
                      <button
                        type="button"
                        onClick={() => setShowPrivacyModal(true)}
                        className="cursor-pointer font-semibold text-primary hover:underline"
                      >
                        Allow
                      </button>{' '}
                      to connect your laptop folders safely.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {usedSources.length > 0 ? (
                        <div className="rounded-control border border-primary/25 bg-primary-soft/45 p-2.5">
                          <p className="num text-[9.5px] font-semibold uppercase tracking-[0.08em] text-primary">
                            Used in latest reply ({usedSources.length})
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {usedSources.map((s, sIdx) => (
                              <span
                                key={`${s.label}-${sIdx}`}
                                className="num max-w-full truncate rounded-full border border-line bg-surface-elevated px-2 py-0.5 text-[10px] font-medium text-ink"
                              >
                                {s.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {hasLocal ? (
                        <div className="rounded-control border border-line bg-surface-elevated p-2.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-ink">Connected folders</span>
                            <span className="num font-semibold text-primary">
                              {privacyInfo.learnedCount} items
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {privacyInfo.folders.map((name) => (
                              <span
                                key={name}
                                className="num rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-muted"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {hasFileRef ? (
                        <div className="rounded-control border border-line bg-surface-elevated p-2.5">
                          <p className="num text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                            In latest turn
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {referencedFiles.map((f) => (
                              <li key={f} className="flex items-center gap-1.5 text-[11.5px] text-ink">
                                <FileText size={12} className="shrink-0 text-primary" aria-hidden="true" />
                                <span className="truncate">{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {hasUploaded ? (
                        <div className="rounded-control border border-line bg-surface-elevated p-2.5">
                          <p className="num text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                            Uploaded ({uploadedSources.length})
                          </p>
                          <ul className="mt-1.5 space-y-1">
                            {uploadedSources.slice(0, 4).map((d) => (
                              <li key={d._id} className="truncate text-[11.5px] text-ink">
                                · {d.name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </>
            )
          })()}

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="num text-[10px] uppercase tracking-[0.08em] text-muted">
                Saved notes
              </p>
              <span className="num text-[10px] font-semibold text-primary">
                {savedNotesCount}
              </span>
            </div>
            {(() => {
              const savedItems = threads.flatMap((t) =>
                t.messages
                  .filter((m) => m.savedToNotes)
                  .map((m) => ({ threadId: t.id, threadTitle: t.title, msg: m })),
              )
              if (savedItems.length === 0) {
                return (
                  <p className="rounded-control border border-dashed border-line bg-surface-elevated p-3 text-[12px] leading-relaxed text-muted">
                    Click <span className="font-medium text-ink">Save</span> on any reply to save it here.
                  </p>
                )
              }
              return (
                <ul className="space-y-2">
                  {savedItems.slice(0, 8).map(({ threadId, threadTitle, msg }) => {
                    const preview = msg.text.replace(/[#*`]/g, '').trim().slice(0, 84)
                    return (
                      <li
                        key={msg.id}
                        className="rounded-control border border-line bg-surface-elevated p-2.5 transition-colors hover:border-primary/35"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveId(threadId)}
                          className="w-full cursor-pointer text-left"
                        >
                          <p className="truncate text-[11.5px] font-semibold text-ink">
                            {threadTitle}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">
                            {preview}…
                          </p>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )
            })()}
          </div>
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
