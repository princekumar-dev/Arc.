/**
 * Arc. Frontend API Client
 * Connects React pages to the Node.js + Express + MongoDB backend (`backend/`).
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'arc-auth-token'

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token)
    else window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken()
  const headers = new Headers(options.headers || {})
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    })
  } catch (err) {
    const raw = err instanceof Error ? err.message : ''
    if (/failed to fetch|networkerror|load failed|fetch/i.test(raw) || err instanceof TypeError) {
      throw new Error('Can’t reach the server right now. Check that the backend is running and try again.')
    }
    throw new Error('Connection interrupted. Please try again in a moment.')
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      setAuthToken(null)
      try {
        window.localStorage.removeItem('arc-user')
      } catch {
        // ignore storage errors
      }
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/app')) {
        window.location.href = '/login'
      }
    }
    const err = await res.json().catch(() => ({ error: { message: '' } }))
    const serverMsg = err?.error?.message?.trim()
    if (serverMsg) throw new Error(serverMsg)
    if (res.status === 401) throw new Error('Invalid email or password.')
    if (res.status === 403) throw new Error('You don’t have permission to perform this action.')
    if (res.status === 404) throw new Error('The requested resource was not found.')
    if (res.status >= 500) throw new Error('Server error. Please try again in a moment.')
    throw new Error(res.statusText || `Request failed (${res.status}).`)
  }

  return res.json() as Promise<T>
}

export const arcApi = {
  health: () => request<{ status: string; database: string; databaseConnected: boolean }>('/health'),

  auth: {
    register: (data: { fullName: string; email: string; password: string }) =>
      request<{ token: string; user: unknown }>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: { email: string; password: string }) =>
      request<{ token: string; user: unknown }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request<{ user: unknown }>('/auth/me'),
  },

  dashboard: () => request<unknown>('/dashboard'),

  planner: {
    get: () => request<unknown>('/planner'),
    createSession: (data: { title: string; subject: string; dateIso: string; start: string; minutes: number }) =>
      request<unknown>('/planner/sessions', { method: 'POST', body: JSON.stringify(data) }),
    deleteSession: (id: string) => request<unknown>(`/planner/sessions/${id}`, { method: 'DELETE' }),
    createGoal: (data: {
      title: string
      description?: string
      deadlineIso?: string
      priority?: string
      schedule?: string
    }) =>
      request<{
        goal: {
          _id: string
          title: string
          deadlineLabel: string
          daysLeft: number
          tasks: {
            taskId: string
            title: string
            status: string
            durationMin: number
            dependsOn: string[]
            dueLabel: string
          }[]
        }
        topologicalOrder: string[]
        priorityScore: number
        schedule: string
        priority: string
      }>('/planner/goals', { method: 'POST', body: JSON.stringify(data) }),
  },

  agents: {
    get: () =>
      request<{
        agents: Array<{
          _id: string
          name: string
          state: 'running' | 'paused' | 'waiting'
          action: string
          lastActive: string
          tasks: Array<{ label: string; value: number }>
        }>
        decisions: Array<{
          _id: string
          time: string
          agent: string
          decision: string
          state: 'auto' | 'pending' | 'approved' | 'rejected'
        }>
        pendingApprovals: Array<{
          _id: string
          agent: string
          title: string
          rationale: string
          impact: string
          risk: string
          requestedLabel: string
          status: string
        }>
        agentsPaused: boolean
      }>('/agents'),
    setState: (id: string, state: 'running' | 'paused' | 'waiting') =>
      request<unknown>(`/agents/${id}`, { method: 'PATCH', body: JSON.stringify({ state }) }),
    pauseAll: () => request<unknown>('/agents/pause-all', { method: 'POST' }),
    resumeAll: () => request<unknown>('/agents/resume-all', { method: 'POST' }),
    resolveDecision: (id: string, state: 'approved' | 'rejected') =>
      request<unknown>(`/agents/decisions/${id}`, { method: 'POST', body: JSON.stringify({ state }) }),
    simulateRecovery: () =>
      request<{
        checkpoint: string
        retriesUsed: number
        retriesAllowed: number
        decision: { _id: string; time: string; agent: string; decision: string; state: 'auto' }
      }>('/agents/simulate-recovery', { method: 'POST' }),
  },

  approvals: {
    get: () => request<unknown>('/approvals'),
    decide: (id: string, status: 'pending' | 'approved' | 'dismissed') =>
      request<unknown>(`/approvals/${id}/decide`, { method: 'POST', body: JSON.stringify({ status }) }),
    adjust: (id: string, slot: string) =>
      request<unknown>(`/approvals/${id}/adjust`, { method: 'POST', body: JSON.stringify({ slot }) }),
  },

  tutor: {
    threads: () => request<unknown>('/tutor/threads'),
    createThread: (data: { title?: string; subject?: string }) =>
      request<unknown>('/tutor/threads', { method: 'POST', body: JSON.stringify(data) }),
    deleteThread: (id: string) => request<unknown>(`/tutor/threads/${id}`, { method: 'DELETE' }),
    sendMessage: (threadId: string, text: string, model?: string, subject?: string) =>
      request<unknown>(`/tutor/threads/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text, model, subject }),
      }),
    toggleSaveNote: (threadId: string, msgId: string) =>
      request<unknown>(`/tutor/threads/${threadId}/messages/${msgId}/save`, { method: 'PATCH' }),
    continueMessage: (threadId: string, msgId: string, model?: string) =>
      request<unknown>(`/tutor/threads/${threadId}/messages/${msgId}/continue`, {
        method: 'POST',
        body: JSON.stringify({ model }),
      }),
    trending: () =>
      request<{ source: 'live' | 'daily'; items: { tag: string; label: string; prompt: string }[] }>(
        '/tutor/trending',
      ),
    suggestions: (data: {
      messages: { role: 'user' | 'assistant'; text: string }[]
      subject?: string
      model?: string
    }) =>
      request<{ source: 'ai' | 'default'; suggestions: string[] }>('/tutor/suggestions', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    visualize: (data: { text: string; subject?: string; model?: string }) =>
      request<{
        source: 'ai' | 'parsed'
        title: string
        summary: string
        steps: {
          step: number
          title: string
          detail: string
          tag: string
          nodes: { id: string; label: string; state: 'pending' | 'active' | 'done' }[]
        }[]
      }>('/tutor/visualize', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },

  documents: {
    list: (category?: string, q?: string) => {
      const params = new URLSearchParams()
      if (category && category !== 'all') params.set('category', category)
      if (q) params.set('q', q)
      const qs = params.toString()
      return request<unknown>(`/documents${qs ? `?${qs}` : ''}`)
    },
    upload: (formData: FormData) => request<unknown>('/documents/upload', { method: 'POST', body: formData }),
    remove: (id: string) => request<unknown>(`/documents/${id}`, { method: 'DELETE' }),
  },

  assessments: {
    list: (status?: string) => request<unknown>(`/assessments${status && status !== 'all' ? `?status=${status}` : ''}`),
    submit: (id: string, score: number) =>
      request<unknown>(`/assessments/${id}/submit`, { method: 'POST', body: JSON.stringify({ score }) }),
  },

  analytics: () => request<unknown>('/analytics'),

  reports: {
    list: () => request<unknown>('/reports'),
    downloadUrl: (id: string) => `${API_BASE}/reports/${id}/download`,
  },

  settings: {
    get: () => request<unknown>('/settings'),
    update: (patch: Record<string, unknown>) =>
      request<unknown>('/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
    dataStats: () =>
      request<{
        goals: number
        threads: number
        reports: number
        approvals: number
        decisions: number
        documents: number
      }>('/data/stats'),
    clearData: (scope: 'chats' | 'goals' | 'reports' | 'approvals' | 'sources' | 'all') =>
      request<{ ok: boolean; scope: string; removed: Record<string, number> }>('/data/clear', {
        method: 'POST',
        body: JSON.stringify({ scope }),
      }),
  },

  code: {
    trace: (data: { lang: string; code: string; entryCall?: string }) =>
      request<unknown>('/code/trace', { method: 'POST', body: JSON.stringify(data) }),
  },

  arcTools: {
    privacy: () =>
      request<{
        localAccess: {
          status: 'unset' | 'granted' | 'denied'
          autoLearn: boolean
          folders: {
            downloads: boolean
            documents: boolean
            desktop: boolean
            pictures: boolean
            videos: boolean
            music: boolean
          }
          consentAt: string | null
          lastLearnedAt: string | null
          learnedSummary: string
          learnedCount: number
        }
        roots: { key: string; label: string; path: string; exists: boolean }[]
      }>('/arc/privacy'),
    updatePrivacy: (patch: {
      status?: 'unset' | 'granted' | 'denied'
      autoLearn?: boolean
      folders?: Partial<{
        downloads: boolean
        documents: boolean
        desktop: boolean
        pictures: boolean
        videos: boolean
        music: boolean
      }>
    }) =>
      request<{
        localAccess: {
          status: 'unset' | 'granted' | 'denied'
          autoLearn: boolean
          folders: {
            downloads: boolean
            documents: boolean
            desktop: boolean
            pictures: boolean
            videos: boolean
            music: boolean
          }
          consentAt: string | null
          lastLearnedAt: string | null
          learnedSummary: string
          learnedCount: number
        }
        learned?: { learnedCount: number; lastLearnedAt: string; foldersScanned: string[] } | null
      }>('/arc/privacy', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    learnFiles: () =>
      request<{
        ok: boolean
        learnedCount: number
        lastLearnedAt: string
        learnedSummary: string
        foldersScanned: string[]
      }>('/arc/privacy/learn', { method: 'POST' }),
    clearLearned: () => request<{ ok: boolean }>('/arc/privacy/clear', { method: 'POST' }),
    tools: () =>
      request<{
        workspaceRoot: string
        roots: { key: string; label: string; path: string; exists: boolean }[]
        tools: { name: string; description: string; sensitive: boolean }[]
      }>('/arc/tools'),
    files: (subdir = '', root = 'workspace') => {
      const qs = new URLSearchParams()
      if (root) qs.set('root', root)
      if (subdir) qs.set('subdir', subdir)
      return request<{
        root: string
        rootPath: string
        requiresPermission?: boolean
        totalCount?: number
        folderCount?: number
        fileCount?: number
        truncated?: boolean
        roots: { key: string; label: string; path: string; exists: boolean }[]
        workspaceRoot: string
        files: {
          path: string
          name: string
          size: number
          isDir?: boolean
          kind?: string
          root?: string
          updatedAt: string
        }[]
      }>(`/arc/files?${qs.toString()}`)
    },
    readFile: (path: string, root = 'workspace') =>
      request<{ root: string; path: string; kind?: string; pages?: number; content: string }>(
        `/arc/files/read?root=${encodeURIComponent(root)}&path=${encodeURIComponent(path)}`,
      ),
    execute: (tool: string, args: Record<string, unknown> = {}) =>
      request<{
        ok?: boolean
        requiresApproval?: boolean
        approvalId?: string
        message?: string
        result?: unknown
      }>('/arc/execute', {
        method: 'POST',
        body: JSON.stringify({ tool, args }),
      }),
  },
}
