/**
 * Arc demo dataset.
 *
 * SYNTHETIC DATA — every value below is authored demonstration content for the
 * frontend-only build. It stands in for a future API response and must be
 * labelled as such wherever a visitor could mistake it for real usage.
 *
 * One coherent world: Prince, one active goal (DSA exam, Dec 30 2026),
 * "today" = Monday Dec 28 2026. All thirteen screens read from here.
 */

export type TaskStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'retry_wait'
  | 'waiting_approval'
  | 'paused'
  | 'blocked'
  | 'completed'
  | 'failed'
  | 'cancelled'

export interface Task {
  id: string
  title: string
  status: TaskStatus
  /** 0–100, only meaningful for running work */
  progress?: number
  /** minutes of work, shown in mono */
  durationMin: number
  dependsOn: string[]
  dueLabel: string
  type: 'reading' | 'quiz' | 'writing' | 'practice' | 'report'
}

export interface DocFile {
  id: string
  name: string
  kind: 'pdf' | 'docx' | 'txt'
  /** Which library filter this document belongs to */
  category?: 'notes' | 'slides' | 'papers' | 'videos'
  size: string
  state: 'ready' | 'processing' | 'failed'
  topics: string[]
  addedLabel: string
}

export interface Approval {
  id: string
  action: string
  detail: string
  context: string
  requestedLabel: string
  risk: 'irreversible' | 'external' | 'sensitive'
}

export interface QuizResult {
  id: string
  title: string
  score: number
  verdict: 'Excellent' | 'Good' | 'Needs work'
  takenLabel: string
}

/* ── Identity ─────────────────────────────────────────────── */

export const student = {
  name: 'Prince',
  fullName: 'Prince',
  email: 'prince@arc.app',
  initials: 'PR',
  memberSince: 'September 2026',
  timezone: 'Asia/Kolkata (GMT+5:30)',
  dailyMinutes: 90,
  level: 'Workspace owner',
}

export const today = {
  short: 'Dec 28, 2026',
  weekday: 'Mon',
  long: 'Monday, December 28, 2026',
}

/* ── Goal ─────────────────────────────────────────────────── */

export const goal = {
  id: 'goal_dsa',
  title: 'Prepare for DSA Exam',
  description:
    'Focus on linked lists and trees using my uploaded notes. Extra practice on weak topics identified from the baseline quiz.',
  deadlineLabel: 'Dec 30, 2026',
  deadlineShort: 'Dec 30',
  daysLeft: 2,
  status: 'Active' as const,
  completion: 78,
  minutesPerDay: 90,
  documentsAttached: 2,
  source: 'Exam · Data Structures & Algorithms',
}

export const activeGoals = 1
export const tasksToday = 3

/* ── Task graph (5 completed · 2 running · 1 pending) ─────── */

export const tasks: Task[] = [
  {
    id: 't1',
    title: 'Extract syllabus topics from notes',
    status: 'completed',
    durationMin: 12,
    dependsOn: [],
    dueLabel: 'Mon · 09:10',
    type: 'reading',
  },
  {
    id: 't2',
    title: 'Baseline knowledge assessment',
    status: 'completed',
    durationMin: 9,
    dependsOn: ['t1'],
    dueLabel: 'Mon · 09:35',
    type: 'quiz',
  },
  {
    id: 't3',
    title: 'Explain linked lists',
    status: 'completed',
    durationMin: 14,
    dependsOn: ['t1'],
    dueLabel: 'Mon · 10:02',
    type: 'reading',
  },
  {
    id: 't4',
    title: 'Practice linked-list problems',
    status: 'completed',
    durationMin: 22,
    dependsOn: ['t3'],
    dueLabel: 'Mon · 10:48',
    type: 'practice',
  },
  {
    id: 't5',
    title: 'Explain trees and traversals',
    status: 'completed',
    durationMin: 16,
    dependsOn: ['t1'],
    dueLabel: 'Mon · 11:20',
    type: 'reading',
  },
  {
    id: 't6',
    title: 'Generate summary notes',
    status: 'running',
    progress: 78,
    durationMin: 6,
    dependsOn: ['t3', 't4'],
    dueLabel: 'Running now',
    type: 'writing',
  },
  {
    id: 't7',
    title: 'Revision quiz: trees',
    status: 'running',
    progress: 41,
    durationMin: 4,
    dependsOn: ['t5'],
    dueLabel: 'Running now',
    type: 'quiz',
  },
  {
    id: 't8',
    title: 'Final revision plan',
    status: 'pending',
    durationMin: 11,
    dependsOn: ['t6', 't7'],
    dueLabel: 'Today · 17:00',
    type: 'writing',
  },
]

export const queueCounts = {
  completed: tasks.filter((t) => t.status === 'completed').length,
  running: tasks.filter((t) => t.status === 'running').length,
  pending: tasks.filter((t) => t.status === 'pending').length,
  failed: 0,
}

/* ── Study plan timeline ──────────────────────────────────── */

export const planSessions = [
  {
    id: 's1',
    title: 'Learn Linked Lists',
    when: 'Today · 1h',
    state: 'done' as const,
    detail: 'Notes + 4 worked examples',
  },
  {
    id: 's2',
    title: 'Practice Problems (Easy)',
    when: 'Today · 45m',
    state: 'active' as const,
    detail: '6 questions · adaptive difficulty',
  },
  {
    id: 's3',
    title: 'Revision + Quiz',
    when: 'Tomorrow · 1h',
    state: 'upcoming' as const,
    detail: 'Trees, traversals, complexity',
  },
]

export const agentStatus = {
  state: 'Running Smoothly',
  since: '2h 14m',
  checkpoint: 'ckpt_9f31',
  retriesUsed: 0,
  retriesAllowed: 3,
}

export const currentTask = {
  title: 'Generating summary notes…',
  progress: 78,
  startedLabel: 'Started 6m ago',
  output: 'linked-lists-and-trees-summary.md',
}

export const activityLog = [
  { id: 'a1', time: '11:42', text: 'Checkpoint saved for “Generate summary notes”', kind: 'ok' as const },
  { id: 'a2', time: '11:38', text: 'Task “Explain trees and traversals” completed', kind: 'ok' as const },
  { id: 'a3', time: '11:31', text: 'Retry 1/3 on “Revision quiz: trees” — model timeout', kind: 'warn' as const },
  { id: 'a4', time: '11:29', text: 'Plan re-ranked: weak topic “tree traversals” promoted', kind: 'info' as const },
  { id: 'a5', time: '11:20', text: 'Task “Explain trees and traversals” completed', kind: 'ok' as const },
]

/* ── Documents ────────────────────────────────────────────── */

export const documents: DocFile[] = [
  {
    id: 'd1',
    name: 'DSA_Notes.pdf',
    kind: 'pdf',
    category: 'notes',
    size: '2.4 MB',
    state: 'ready',
    topics: ['Linked lists', 'Trees', 'Complexity'],
    addedLabel: 'Dec 21',
  },
  {
    id: 'd2',
    name: 'ML_Concepts.pdf',
    kind: 'pdf',
    category: 'notes',
    size: '3.1 MB',
    state: 'ready',
    topics: ['Regression', 'Classification'],
    addedLabel: 'Dec 23',
  },
  {
    id: 'd3',
    name: 'DBMS_Unit3.docx',
    kind: 'docx',
    category: 'notes',
    size: '860 KB',
    state: 'processing',
    topics: [],
    addedLabel: 'Today',
  },
  {
    id: 'd4',
    name: 'Graphs_Revision_Slides.pdf',
    kind: 'pdf',
    category: 'slides',
    size: '5.2 MB',
    state: 'ready',
    topics: ['Shortest path', 'Minimum spanning tree'],
    addedLabel: 'Dec 27',
  },
  {
    id: 'd5',
    name: 'DSA_Past_Paper_2025.pdf',
    kind: 'pdf',
    category: 'papers',
    size: '1.1 MB',
    state: 'ready',
    topics: ['Arrays', 'Trees', 'Dynamic programming'],
    addedLabel: 'Dec 24',
  },
  {
    id: 'd6',
    name: 'Lecture_Summary_Trees.txt',
    kind: 'txt',
    category: 'notes',
    size: '48 KB',
    state: 'ready',
    topics: ['Traversals'],
    addedLabel: 'Dec 26',
  },
]

/* ── Assessments ──────────────────────────────────────────── */

export const upcomingQuiz = {
  title: 'DSA Quiz — Linked Lists',
  meta: '10 Questions · 15 min',
  generatedBy: 'Generated from DSA_Notes.pdf',
}

export const pastScores: QuizResult[] = [
  { id: 'q1', title: 'Linked Lists — Easy set', score: 92, verdict: 'Excellent', takenLabel: 'Dec 26' },
  { id: 'q2', title: 'Trees — Baseline set', score: 78, verdict: 'Good', takenLabel: 'Dec 27' },
]

/* ── Analytics ────────────────────────────────────────────── */

/** Mon–Sun completion of daily study target (%) */
export const weekProgress = [
  { label: 'Mon', you: 62, classAvg: 55 },
  { label: 'Tue', you: 71, classAvg: 57 },
  { label: 'Wed', you: 58, classAvg: 59 },
  { label: 'Thu', you: 80, classAvg: 61 },
  { label: 'Fri', you: 74, classAvg: 60 },
  { label: 'Sat', you: 88, classAvg: 64 },
  { label: 'Sun', you: 78, classAvg: 66 },
]

export const topicMastery = [
  { topic: 'DSA', mastery: 92 },
  { topic: 'ML', mastery: 85 },
  { topic: 'DBMS', mastery: 76 },
  { topic: 'Web Dev', mastery: 70 },
]

export const scoreHistory = [
  { label: 'Dec 15', score: 64 },
  { label: 'Dec 18', score: 71 },
  { label: 'Dec 21', score: 69 },
  { label: 'Dec 24', score: 82 },
  { label: 'Dec 26', score: 92 },
  { label: 'Dec 27', score: 78 },
]

export const analyticsSummary = {
  completion: 78,
  streakDays: 6,
  hoursThisWeek: 9.4,
  weakTopic: 'Tree traversals',
}

/* ── Approvals ────────────────────────────────────────────── */

export const approvals: Approval[] = [
  {
    id: 'ap1',
    action: 'Submit assignment',
    detail: 'Final DSA Project Report',
    context:
      'The report is complete and scored 88/100 in self-review. Submitting sends it to the course portal under your name and cannot be withdrawn.',
    requestedLabel: 'Requested 2m ago',
    risk: 'irreversible',
  },
  {
    id: 'ap2',
    action: 'Email progress summary',
    detail: 'Weekly digest to mentor',
    context: 'The agent wants to send your weekly progress summary to the mentor address saved in your profile.',
    requestedLabel: 'Requested 26m ago',
    risk: 'external',
  },
]

export const approvalHistory = [
  { id: 'h1', action: 'Regenerate study plan', decision: 'Approved', when: 'Dec 27 · 19:04' },
  { id: 'h2', action: 'Delete draft: trees-summary.md', decision: 'Rejected', when: 'Dec 26 · 14:22' },
]

/* ── Reports ──────────────────────────────────────────────── */

export const weeklyReport = {
  title: 'Weekly Learning',
  range: 'Dec 21 – Dec 27, 2026',
  tasksCompleted: 24,
  tasksPlanned: 27,
  accuracy: 84,
  focusHours: 9.4,
  headline: 'You finished 24 of 27 planned tasks and raised DSA mastery from 71% to 92%.',
}

export const goalReports = [
  { id: 'r1', title: 'Baseline assessment report', date: 'Dec 22, 2026', pages: 4 },
  { id: 'r2', title: 'Linked lists mastery report', date: 'Dec 26, 2026', pages: 6 },
  { id: 'r3', title: 'Mid-plan progress report', date: 'Dec 27, 2026', pages: 5 },
]

/* ── Tutor conversation ───────────────────────────────────── */

export const tutorThread = [
  {
    id: 'm1',
    role: 'user' as const,
    text: 'Explain dynamic programming with example',
  },
  {
    id: 'm2',
    role: 'assistant' as const,
    text: 'Dynamic programming is an optimization technique… Here’s a simple example: Fibonacci sequence.',
    code: `int fib(int n) {
  if (n <= 1) return n;
  return fib(n-1) + fib(n-2);
}`,
  },
]

export const tutorSuggestions = [
  'Plan a weekly research summary workflow',
  'How does checkpoint recovery work?',
  'Draft an incident mitigation checklist',
]

/* ── Notifications ────────────────────────────────────────── */

export const notifications = [
  { id: 'n1', text: 'Weekly report pipeline is 78% complete', time: 'now', unread: true },
  { id: 'n2', text: 'Approval needed: publish completion report', time: '2m', unread: true },
  { id: 'n3', text: 'Checkpoint saved — 0 failures detected', time: '1h', unread: false },
]

/* ── Landing stats (copy supplied by the reference brief) ─── */

export const landingStats = [
  { value: 'DAG', label: 'Validated Plans' },
  { value: 'Auto', label: 'Checkpoint Recovery' },
  { value: 'SLA', label: 'Deadline Tracking' },
  { value: 'HITL', label: 'Approval Gates' },
]

/* ── Shared demo labels ───────────────────────────────────── */

/** Show this wherever numbers or content could be mistaken for real usage. */
export const demoNote =
  'Synthetic demo data — generated for this frontend build. No real accounts, usage, or results.'

export const synthetic = { isDemo: true, label: demoNote }

/** Alias used by the Settings screen. */
export const user = student

/* ── Subjects ─────────────────────────────────────────────── */

export interface Subject {
  id: string
  name: string
  short: string
  color: string
}

export const subjects: Subject[] = [
  { id: 'dsa', name: 'Data Structures & Algorithms', short: 'DSA', color: '#174EA6' },
  { id: 'ml', name: 'Machine Learning', short: 'ML', color: '#0891B2' },
  { id: 'dbms', name: 'Database Systems', short: 'DBMS', color: '#0F7A56' },
  { id: 'web', name: 'Web Development', short: 'Web Dev', color: '#A86207' },
]

/* ── Study planner week (Mon Dec 28 → Sun Jan 3) ──────────── */

export interface Session {
  id: string
  day: string
  dayNum: string
  dateLabel: string
  subject: string
  title: string
  start: string
  minutes: number
  today?: boolean
}

export const sessions: Session[] = [
  { id: 'w1', day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', subject: 'DSA', title: 'Last-mile revision: graphs', start: '16:00', minutes: 60, today: true },
  { id: 'w2', day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', subject: 'DSA', title: 'Practice set: shortest path', start: '17:15', minutes: 45, today: true },
  { id: 'w3', day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', subject: 'ML', title: 'Feature engineering recap', start: '20:00', minutes: 30, today: true },
  { id: 'w4', day: 'Tue', dayNum: '29', dateLabel: 'Dec 29', subject: 'DSA', title: 'Mock test: full syllabus', start: '16:30', minutes: 90 },
  { id: 'w5', day: 'Tue', dayNum: '29', dateLabel: 'Dec 29', subject: 'DBMS', title: 'Normalization drill', start: '19:00', minutes: 45 },
  { id: 'w6', day: 'Wed', dayNum: '30', dateLabel: 'Dec 30', subject: 'DSA', title: 'Pre-exam warm-up', start: '09:00', minutes: 30 },
  { id: 'w7', day: 'Wed', dayNum: '30', dateLabel: 'Dec 30', subject: 'DSA', title: 'DSA Final Exam', start: '14:00', minutes: 120 },
  { id: 'w8', day: 'Thu', dayNum: '31', dateLabel: 'Dec 31', subject: 'DBMS', title: 'ER diagrams review', start: '17:00', minutes: 45 },
  { id: 'w9', day: 'Fri', dayNum: '1', dateLabel: 'Jan 1', subject: 'ML', title: 'Regression practice', start: '11:00', minutes: 60 },
  { id: 'w10', day: 'Sat', dayNum: '2', dateLabel: 'Jan 2', subject: 'DBMS', title: 'Unit 3 quiz prep', start: '10:00', minutes: 60 },
  { id: 'w11', day: 'Sat', dayNum: '2', dateLabel: 'Jan 2', subject: 'Web Dev', title: 'API patterns', start: '16:00', minutes: 45 },
]

export const deadlines = [
  { id: 'dl1', title: 'DSA Final Revision', subject: 'DSA', dueLabel: 'Dec 30, 2026', daysLeft: 2, state: 'due' },
  { id: 'dl2', title: 'DBMS Unit 3 quiz', subject: 'DBMS', dueLabel: 'Jan 2, 2026', daysLeft: 5, state: 'upcoming' },
  { id: 'dl3', title: 'ML regression report', subject: 'ML', dueLabel: 'Jan 5, 2026', daysLeft: 8, state: 'upcoming' },
  { id: 'dl4', title: 'Web Dev portfolio review', subject: 'Web Dev', dueLabel: 'Jan 9, 2026', daysLeft: 12, state: 'upcoming' },
]

/* ── Agent work + decisions ───────────────────────────────── */

export interface AgentWork {
  id: string
  agent: string
  state: 'running' | 'paused' | 'waiting'
  action: string
  lastActive: string
  tasks: { label: string; value: number }[]
}

export const agentTasks: AgentWork[] = [
  {
    id: 'ag1',
    agent: 'Planning agent',
    state: 'running',
    action: 'Re-ranking this week now that the exam date is confirmed',
    lastActive: 'Active now',
    tasks: [
      { label: 'Validate task graph', value: 100 },
      { label: 'Rebalance study load', value: 64 },
    ],
  },
  {
    id: 'ag2',
    agent: 'Research agent',
    state: 'running',
    action: 'Summarising “graphs — shortest path” into revision notes',
    lastActive: 'Active now',
    tasks: [
      { label: 'Read source chapters', value: 82 },
      { label: 'Draft summary', value: 41 },
    ],
  },
  {
    id: 'ag3',
    agent: 'Tutor agent',
    state: 'paused',
    action: 'Paused while you work through a practice set',
    lastActive: 'Paused 12m ago',
    tasks: [{ label: 'Queue explanations', value: 30 }],
  },
  {
    id: 'ag4',
    agent: 'Assessment agent',
    state: 'waiting',
    action: 'Waiting to publish the DBMS Unit 3 quiz',
    lastActive: 'Waiting 8m ago',
    tasks: [
      { label: 'Generate questions', value: 100 },
      { label: 'Difficulty calibration', value: 100 },
    ],
  },
  {
    id: 'ag5',
    agent: 'Review agent',
    state: 'running',
    action: 'Checking yesterday’s answers for weak spots',
    lastActive: 'Active now',
    tasks: [
      { label: 'Scan answers', value: 57 },
      { label: 'Flag topics', value: 20 },
    ],
  },
]

export const decisions = [
  { id: 'dc1', time: '11:42', agent: 'Planning agent', decision: 'Moved “DBMS normalization drill” to Thursday to protect exam-day focus', state: 'auto' },
  { id: 'dc2', time: '11:15', agent: 'Assessment agent', decision: 'Publish DBMS Unit 3 quiz (12 questions)', state: 'pending' },
  { id: 'dc3', time: '10:58', agent: 'Research agent', decision: 'Add “A* search” to the revision queue', state: 'approved' },
  { id: 'dc4', time: '09:30', agent: 'Review agent', decision: 'Flag “tree traversals” for extra practice', state: 'approved' },
  { id: 'dc5', time: 'Yesterday', agent: 'Tutor agent', decision: 'Send daily recap to mentor', state: 'rejected' },
]

/* ── Assessments ──────────────────────────────────────────── */

export interface Assessment {
  id: string
  title: string
  subject: string
  type: string
  dateLabel: string
  score?: number
  status: 'not_started' | 'in_progress' | 'completed' | 'review'
}

export const assessments: Assessment[] = [
  { id: 'as1', title: 'Linked Lists — Easy set', subject: 'DSA', type: 'Quiz', dateLabel: 'Dec 26', score: 92, status: 'completed' },
  { id: 'as2', title: 'Trees — Baseline set', subject: 'DSA', type: 'Quiz', dateLabel: 'Dec 27', score: 78, status: 'completed' },
  { id: 'as3', title: 'Graphs — Adaptive practice', subject: 'DSA', type: 'Practice test', dateLabel: 'Today', status: 'in_progress' },
  { id: 'as4', title: 'DBMS Unit 3 — Normalization', subject: 'DBMS', type: 'Quiz', dateLabel: 'Jan 2', status: 'not_started' },
  { id: 'as5', title: 'ML Regression — Problem set', subject: 'ML', type: 'Practice test', dateLabel: 'Dec 21', score: 84, status: 'review' },
  { id: 'as6', title: 'DSA Past paper — 2025', subject: 'DSA', type: 'Past paper', dateLabel: 'Jan 4', status: 'not_started' },
]

/* ── Tutor conversation (rich thread) ─────────────────────── */

export const tutorChat = [
  { id: 't1', role: 'user', subject: 'DSA', time: '11:02', text: 'Why does an inorder traversal of a BST come out sorted?' },
  {
    id: 't2',
    role: 'assistant',
    subject: 'DSA',
    time: '11:02',
    text: 'Inorder visits left subtree → node → right subtree. In a BST every value in the left subtree is smaller and every value in the right is larger, so each node is emitted after everything smaller and before everything larger — the sequence is sorted by construction.',
  },
  { id: 't3', role: 'user', subject: 'DSA', time: '11:04', text: 'And if the tree is unbalanced?' },
  {
    id: 't4',
    role: 'assistant',
    subject: 'DSA',
    time: '11:04',
    text: 'The order is still sorted — balance only changes cost. A skewed tree degrades to O(n) per operation instead of O(log n), which is exactly why self-balancing trees exist. Want two practice problems on this?',
  },
]
