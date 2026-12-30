import mongoose from 'mongoose'

const { Schema } = mongoose

/* ── User ─────────────────────────────────────────────────── */
const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    initials: { type: String, default: 'AR' },
    level: { type: String, default: 'Workspace owner' },
    timezone: { type: String, default: 'Asia/Kolkata (GMT+5:30)' },
    memberSince: { type: String, default: 'December 2026' },
    dailyMinutes: { type: Number, default: 90, min: 15, max: 480 },
    focusMode: { type: Boolean, default: true },
    autonomy: {
      type: String,
      enum: ['supervised', 'balanced', 'autonomous'],
      default: 'balanced',
    },
    approvalThreshold: {
      type: String,
      enum: ['all', 'external', 'irreversible', 'none'],
      default: 'external',
    },
    agentsPaused: { type: Boolean, default: false },
    notifications: {
      briefing: { type: Boolean, default: true },
      approvalAlerts: { type: Boolean, default: true },
      weeklyReport: { type: Boolean, default: false },
      failureAlerts: { type: Boolean, default: true },
      quietHours: { type: Boolean, default: false },
    },
    appearance: {
      theme: { type: String, enum: ['light', 'dark'], default: 'light' },
      accent: { type: String, enum: ['teal', 'cobalt', 'sage', 'indigo', 'dusk', 'dune'], default: 'teal' },
      density: { type: String, enum: ['comfortable', 'compact'], default: 'comfortable' },
      fluidMotion: { type: Boolean, default: true },
    },
    localAccess: {
      status: { type: String, enum: ['unset', 'granted', 'denied'], default: 'unset' },
      autoLearn: { type: Boolean, default: true },
      folders: {
        downloads: { type: Boolean, default: true },
        documents: { type: Boolean, default: true },
        desktop: { type: Boolean, default: false },
        pictures: { type: Boolean, default: false },
        videos: { type: Boolean, default: false },
        music: { type: Boolean, default: false },
      },
      consentAt: { type: Date, default: null },
      lastLearnedAt: { type: Date, default: null },
      learnedSummary: { type: String, default: '' },
      learnedCount: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
)

/* ── Goal + embedded dependency-aware Task DAG ───────────── */
const taskSubSchema = new Schema(
  {
    taskId: { type: String, required: true },
    title: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'pending',
        'queued',
        'running',
        'retry_wait',
        'waiting_approval',
        'paused',
        'blocked',
        'completed',
        'failed',
        'cancelled',
      ],
      default: 'pending',
    },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    durationMin: { type: Number, default: 15 },
    dependsOn: { type: [String], default: [] },
    dueLabel: { type: String, default: 'Scheduled' },
    type: {
      type: String,
      enum: ['reading', 'quiz', 'writing', 'practice', 'report'],
      default: 'reading',
    },
    checkpoint: { type: String, default: null },
    output: { type: String, default: '' },
  },
  { _id: false },
)

const goalSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    deadlineLabel: { type: String, required: true },
    deadlineIso: { type: String, default: '' },
    daysLeft: { type: Number, default: 7 },
    status: { type: String, enum: ['Active', 'Completed', 'Paused'], default: 'Active' },
    completion: { type: Number, default: 0, min: 0, max: 100 },
    minutesPerDay: { type: Number, default: 90 },
    source: { type: String, default: 'Custom Study Goal' },
    tasks: { type: [taskSubSchema], default: [] },
  },
  { timestamps: true },
)

/* ── Study Planner Sessions & Deadlines ───────────────────── */
const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    day: { type: String, required: true },
    dayNum: { type: String, required: true },
    dateLabel: { type: String, required: true },
    dateIso: { type: String, required: true },
    subject: { type: String, required: true },
    title: { type: String, required: true },
    start: { type: String, required: true },
    minutes: { type: Number, required: true, default: 45 },
    today: { type: Boolean, default: false },
  },
  { timestamps: true },
)

const deadlineSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    dueLabel: { type: String, required: true },
    daysLeft: { type: Number, required: true },
    state: { type: String, enum: ['due', 'upcoming'], default: 'upcoming' },
  },
  { timestamps: true },
)

/* ── Autonomous Agents & Decisions ────────────────────────── */
const agentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    state: { type: String, enum: ['running', 'paused', 'waiting'], default: 'running' },
    action: { type: String, required: true },
    lastActive: { type: String, default: 'Active now' },
    tasks: {
      type: [
        {
          label: { type: String, required: true },
          value: { type: Number, default: 0, min: 0, max: 100 },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
)

const decisionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    time: { type: String, required: true },
    agent: { type: String, required: true },
    decision: { type: String, required: true },
    state: { type: String, enum: ['auto', 'pending', 'approved', 'rejected'], default: 'auto' },
  },
  { timestamps: true },
)

/* ── Approvals (with SHA-256 actionHash from TaskPilot) ───── */
const approvalSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    agent: { type: String, required: true },
    title: { type: String, required: true },
    rationale: { type: String, required: true },
    impact: { type: String, required: true },
    preview: { type: String, required: true },
    risk: {
      type: String,
      enum: ['irreversible', 'external', 'sensitive', 'reversible'],
      default: 'sensitive',
    },
    actionHash: { type: String, required: true },
    requestedLabel: { type: String, default: 'Just now' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'dismissed'],
      default: 'pending',
    },
    adjustedSlot: { type: String, default: null },
  },
  { timestamps: true },
)

/* ── Documents ────────────────────────────────────────────── */
const documentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    kind: { type: String, enum: ['pdf', 'docx', 'txt'], default: 'pdf' },
    category: { type: String, enum: ['notes', 'slides', 'papers', 'videos'], default: 'notes' },
    size: { type: String, default: '0 KB' },
    state: { type: String, enum: ['ready', 'processing', 'failed'], default: 'ready' },
    topics: { type: [String], default: [] },
    addedLabel: { type: String, default: 'Today' },
    storagePath: { type: String, default: null },
  },
  { timestamps: true },
)

/* ── Assessments ──────────────────────────────────────────── */
const assessmentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    type: { type: String, default: 'Quiz' },
    dateLabel: { type: String, default: 'Today' },
    score: { type: Number, default: null },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed', 'review'],
      default: 'not_started',
    },
  },
  { timestamps: true },
)

/* ── AI Tutor Threads ─────────────────────────────────────── */
const tutorMessageSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true },
    time: { type: String, required: true },
    code: { type: String, default: null },
    savedToNotes: { type: Boolean, default: false },
    grounding: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
)

const tutorThreadSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, default: 'General' },
    group: { type: String, enum: ['Today', 'Previous 7 days'], default: 'Today' },
    messages: { type: [tutorMessageSchema], default: [] },
  },
  { timestamps: true },
)

/* ── Reports ──────────────────────────────────────────────── */
const reportSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    goalId: { type: Schema.Types.ObjectId, ref: 'Goal', default: null },
    title: { type: String, required: true },
    range: { type: String, default: 'Dec 21 – Dec 27, 2026' },
    date: { type: String, required: true },
    pages: { type: Number, default: 4 },
    featured: { type: Boolean, default: false },
    headline: { type: String, default: '' },
    objectiveText: { type: String, default: '' },
    taskResults: {
      type: [
        {
          taskId: String,
          title: String,
          status: String,
          durationMin: Number,
          dependsOn: [String],
          checkpoint: String,
          output: String,
        },
      ],
      default: [],
    },
    tasksCompleted: { type: Number, default: 0 },
    tasksPlanned: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    focusHours: { type: Number, default: 0 },
  },
  { timestamps: true },
)

/* Explicit collection names inside database "arc" */
export const User = mongoose.model('User', userSchema, 'users')
export const Goal = mongoose.model('Goal', goalSchema, 'goals')
export const PlanSession = mongoose.model('PlanSession', sessionSchema, 'sessions')
export const Deadline = mongoose.model('Deadline', deadlineSchema, 'deadlines')
export const Agent = mongoose.model('Agent', agentSchema, 'agents')
export const Decision = mongoose.model('Decision', decisionSchema, 'decisions')
export const Approval = mongoose.model('Approval', approvalSchema, 'approvals')
export const StudyDocument = mongoose.model('StudyDocument', documentSchema, 'documents')
export const Assessment = mongoose.model('Assessment', assessmentSchema, 'assessments')
export const TutorThread = mongoose.model('TutorThread', tutorThreadSchema, 'tutor_threads')
export const Report = mongoose.model('Report', reportSchema, 'reports')
