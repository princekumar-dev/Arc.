import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { connectDB } from './config/db.js'
import {
  Agent,
  Approval,
  Assessment,
  Deadline,
  Decision,
  Goal,
  PlanSession,
  Report,
  StudyDocument,
  TutorThread,
  User,
} from './models/index.js'
import { computeActionHash } from './engine/dag.js'

/**
 * Idempotent seeder: ensures database "arc" has all collections populated
 * with Prince's coherent demo dataset on first startup.
 */
export async function seedIfEmpty() {
  let user = await User.findOne({ email: 'prince@arc.app' })
  if (!user) {
    const passwordHash = await bcrypt.hash('password123', 10)
    user = await User.create({
      fullName: 'Prince Rathore',
      email: 'prince@arc.app',
      passwordHash,
      initials: 'PR',
      level: 'Undergraduate · Computer Science',
      timezone: 'Asia/Kolkata (GMT+5:30)',
      memberSince: 'September 2026',
      dailyMinutes: 90,
      appearance: {
        theme: 'light',
        accent: 'teal',
        density: 'comfortable',
        fluidMotion: true,
      },
    })
    console.log('[seed] Created default user prince@arc.app (password: password123)')
  }

  const uid = user._id

  if ((await Goal.countDocuments({ userId: uid })) === 0) {
    await Goal.create({
      userId: uid,
      title: 'Prepare for DSA Exam',
      description:
        'Focus on linked lists and trees using uploaded class notes. Extra practice on weak topics identified from the baseline quiz.',
      deadlineLabel: 'Dec 30, 2026',
      deadlineIso: '2026-12-30',
      daysLeft: 2,
      status: 'Active',
      completion: 78,
      minutesPerDay: 90,
      source: 'Exam · Data Structures & Algorithms',
      tasks: [
        { taskId: 't1', title: 'Extract syllabus topics from notes', status: 'completed', progress: 100, durationMin: 12, dependsOn: [], dueLabel: 'Mon · 09:10', type: 'reading', checkpoint: 'ckpt_1a02' },
        { taskId: 't2', title: 'Baseline knowledge assessment', status: 'completed', progress: 100, durationMin: 9, dependsOn: ['t1'], dueLabel: 'Mon · 09:35', type: 'quiz', checkpoint: 'ckpt_2b19' },
        { taskId: 't3', title: 'Explain linked lists', status: 'completed', progress: 100, durationMin: 14, dependsOn: ['t1'], dueLabel: 'Mon · 10:02', type: 'reading', checkpoint: 'ckpt_3c40' },
        { taskId: 't4', title: 'Practice linked-list problems', status: 'completed', progress: 100, durationMin: 22, dependsOn: ['t3'], dueLabel: 'Mon · 10:48', type: 'practice', checkpoint: 'ckpt_4d81' },
        { taskId: 't5', title: 'Explain trees and traversals', status: 'completed', progress: 100, durationMin: 16, dependsOn: ['t1'], dueLabel: 'Mon · 11:20', type: 'reading', checkpoint: 'ckpt_5e22' },
        { taskId: 't6', title: 'Generate summary notes', status: 'running', progress: 78, durationMin: 6, dependsOn: ['t3', 't4'], dueLabel: 'Running now', type: 'writing', checkpoint: 'ckpt_9f31' },
        { taskId: 't7', title: 'Revision quiz: trees', status: 'running', progress: 41, durationMin: 4, dependsOn: ['t5'], dueLabel: 'Running now', type: 'quiz', checkpoint: 'ckpt_9f32' },
        { taskId: 't8', title: 'Final revision plan', status: 'pending', progress: 0, durationMin: 11, dependsOn: ['t6', 't7'], dueLabel: 'Today · 17:00', type: 'writing' },
      ],
    })
  }

  if ((await PlanSession.countDocuments({ userId: uid })) === 0) {
    await PlanSession.insertMany([
      { userId: uid, day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', dateIso: '2026-12-28', subject: 'DSA', title: 'Last-mile revision: graphs', start: '16:00', minutes: 60, today: true },
      { userId: uid, day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', dateIso: '2026-12-28', subject: 'DSA', title: 'Practice set: shortest path', start: '17:15', minutes: 45, today: true },
      { userId: uid, day: 'Mon', dayNum: '28', dateLabel: 'Dec 28', dateIso: '2026-12-28', subject: 'ML', title: 'Feature engineering recap', start: '20:00', minutes: 30, today: true },
      { userId: uid, day: 'Tue', dayNum: '29', dateLabel: 'Dec 29', dateIso: '2026-12-29', subject: 'DSA', title: 'Mock test: full syllabus', start: '16:30', minutes: 90 },
      { userId: uid, day: 'Tue', dayNum: '29', dateLabel: 'Dec 29', dateIso: '2026-12-29', subject: 'DBMS', title: 'Normalization drill', start: '19:00', minutes: 45 },
      { userId: uid, day: 'Wed', dayNum: '30', dateLabel: 'Dec 30', dateIso: '2026-12-30', subject: 'DSA', title: 'Pre-exam warm-up', start: '09:00', minutes: 30 },
      { userId: uid, day: 'Wed', dayNum: '30', dateLabel: 'Dec 30', dateIso: '2026-12-30', subject: 'DSA', title: 'DSA Final Exam', start: '14:00', minutes: 120 },
      { userId: uid, day: 'Thu', dayNum: '31', dateLabel: 'Dec 31', dateIso: '2026-12-31', subject: 'DBMS', title: 'ER diagrams review', start: '17:00', minutes: 45 },
      { userId: uid, day: 'Fri', dayNum: '1', dateLabel: 'Jan 1', dateIso: '2027-01-01', subject: 'ML', title: 'Regression practice', start: '11:00', minutes: 60 },
      { userId: uid, day: 'Sat', dayNum: '2', dateLabel: 'Jan 2', dateIso: '2027-01-02', subject: 'DBMS', title: 'Unit 3 quiz prep', start: '10:00', minutes: 60 },
      { userId: uid, day: 'Sat', dayNum: '2', dateLabel: 'Jan 2', dateIso: '2027-01-02', subject: 'Web Dev', title: 'API patterns', start: '16:00', minutes: 45 },
    ])
  }

  if ((await Deadline.countDocuments({ userId: uid })) === 0) {
    await Deadline.insertMany([
      { userId: uid, title: 'DSA Final Revision', subject: 'DSA', dueLabel: 'Dec 30, 2026', daysLeft: 2, state: 'due' },
      { userId: uid, title: 'DBMS Unit 3 quiz', subject: 'DBMS', dueLabel: 'Jan 2, 2027', daysLeft: 5, state: 'upcoming' },
      { userId: uid, title: 'ML regression report', subject: 'ML', dueLabel: 'Jan 5, 2027', daysLeft: 8, state: 'upcoming' },
      { userId: uid, title: 'Web Dev portfolio review', subject: 'Web Dev', dueLabel: 'Jan 9, 2027', daysLeft: 12, state: 'upcoming' },
    ])
  }

  if ((await Agent.countDocuments({ userId: uid })) === 0) {
    await Agent.insertMany([
      {
        userId: uid,
        name: 'Planning agent',
        state: 'running',
        action: 'Re-ranking this week now that the exam date is confirmed',
        lastActive: 'Active now',
        tasks: [
          { label: 'Validate task graph', value: 100 },
          { label: 'Rebalance study load', value: 64 },
        ],
      },
      {
        userId: uid,
        name: 'Research agent',
        state: 'running',
        action: 'Summarising “graphs — shortest path” into revision notes',
        lastActive: 'Active now',
        tasks: [
          { label: 'Read source chapters', value: 82 },
          { label: 'Draft summary', value: 41 },
        ],
      },
      {
        userId: uid,
        name: 'Tutor agent',
        state: 'paused',
        action: 'Paused while you work through a practice set',
        lastActive: 'Paused 12m ago',
        tasks: [{ label: 'Queue explanations', value: 30 }],
      },
      {
        userId: uid,
        name: 'Assessment agent',
        state: 'waiting',
        action: 'Waiting to publish the DBMS Unit 3 quiz',
        lastActive: 'Waiting 8m ago',
        tasks: [
          { label: 'Generate questions', value: 100 },
          { label: 'Difficulty calibration', value: 100 },
        ],
      },
      {
        userId: uid,
        name: 'Review agent',
        state: 'running',
        action: 'Checking yesterday’s answers for weak spots',
        lastActive: 'Active now',
        tasks: [
          { label: 'Scan answers', value: 57 },
          { label: 'Flag topics', value: 20 },
        ],
      },
    ])
  }

  if ((await Decision.countDocuments({ userId: uid })) === 0) {
    await Decision.insertMany([
      { userId: uid, time: '11:42', agent: 'Planning agent', decision: 'Moved “DBMS normalization drill” to Thursday to protect exam-day focus', state: 'auto' },
      { userId: uid, time: '11:15', agent: 'Assessment agent', decision: 'Publish DBMS Unit 3 quiz (12 questions)', state: 'pending' },
      { userId: uid, time: '10:58', agent: 'Research agent', decision: 'Add “A* search” to the revision queue', state: 'approved' },
      { userId: uid, time: '09:30', agent: 'Review agent', decision: 'Flag “tree traversals” for extra practice', state: 'approved' },
      { userId: uid, time: 'Yesterday', agent: 'Tutor agent', decision: 'Send daily recap to mentor', state: 'rejected' },
    ])
  }

  if ((await Approval.countDocuments({ userId: uid })) === 0) {
    const rawApprovals = [
      {
        agent: 'Assignment Agent',
        title: 'Submit Final DSA Project Report',
        rationale: 'The report is complete and scored 88/100 in self-review. Submitting sends it to the course portal under your name and cannot be withdrawn.',
        impact: 'Affects 1 submission',
        preview: 'Sends the finished report to the course portal under your name.',
        risk: 'irreversible',
        requestedLabel: 'Requested 2m ago',
      },
      {
        agent: 'Report Agent',
        title: 'Email progress summary: Weekly digest to mentor',
        rationale: 'The agent wants to send your weekly progress summary to the mentor address saved in your profile.',
        impact: 'Affects 1 email',
        preview: 'Hours, scores and plan changes as a one-page digest.',
        risk: 'external',
        requestedLabel: 'Requested 26m ago',
      },
      {
        agent: 'Planner Agent',
        title: "Reorder this week's study plan",
        rationale: 'Tree traversals was your weakest area in the Dec 27 quiz, so revision now runs before any new material.',
        impact: 'Affects 3 sessions',
        preview: 'Practice moves to Wed; the revision quiz moves to Fri 18:00.',
        risk: 'sensitive',
        requestedLabel: 'Requested 41m ago',
      },
      {
        agent: 'Tutor Agent',
        title: 'Generate a 10-question trees quiz',
        rationale: 'A short check before Friday keeps the two weakest sub-topics from slipping before the exam.',
        impact: 'Affects 1 assessment · 10 questions',
        preview: 'Adds “Revision quiz: trees” on Fri at 17:30.',
        risk: 'reversible',
        requestedLabel: 'Requested 52m ago',
      },
    ]

    await Approval.insertMany(
      rawApprovals.map((a) => ({
        userId: uid,
        ...a,
        actionHash: computeActionHash({ title: a.title, impact: a.impact, risk: a.risk }),
      })),
    )
  }

  if ((await StudyDocument.countDocuments({ userId: uid })) === 0) {
    await StudyDocument.insertMany([
      { userId: uid, name: 'DSA_Notes.pdf', kind: 'pdf', category: 'notes', size: '2.4 MB', state: 'ready', topics: ['Linked lists', 'Trees', 'Complexity'], addedLabel: 'Dec 21' },
      { userId: uid, name: 'ML_Concepts.pdf', kind: 'pdf', category: 'notes', size: '3.1 MB', state: 'ready', topics: ['Regression', 'Classification'], addedLabel: 'Dec 23' },
      { userId: uid, name: 'DBMS_Unit3.docx', kind: 'docx', category: 'notes', size: '860 KB', state: 'processing', topics: [], addedLabel: 'Today' },
      { userId: uid, name: 'Graphs_Revision_Slides.pdf', kind: 'pdf', category: 'slides', size: '5.2 MB', state: 'ready', topics: ['Shortest path', 'Minimum spanning tree'], addedLabel: 'Dec 27' },
      { userId: uid, name: 'DSA_Past_Paper_2025.pdf', kind: 'pdf', category: 'papers', size: '1.1 MB', state: 'ready', topics: ['Arrays', 'Trees', 'Dynamic programming'], addedLabel: 'Dec 24' },
      { userId: uid, name: 'Lecture_Summary_Trees.txt', kind: 'txt', category: 'notes', size: '48 KB', state: 'ready', topics: ['Traversals'], addedLabel: 'Dec 26' },
    ])
  }

  if ((await Assessment.countDocuments({ userId: uid })) === 0) {
    await Assessment.insertMany([
      { userId: uid, title: 'Linked Lists — Easy set', subject: 'DSA', type: 'Quiz', dateLabel: 'Dec 26', score: 92, status: 'completed' },
      { userId: uid, title: 'Trees — Baseline set', subject: 'DSA', type: 'Quiz', dateLabel: 'Dec 27', score: 78, status: 'completed' },
      { userId: uid, title: 'Graphs — Adaptive practice', subject: 'DSA', type: 'Practice test', dateLabel: 'Today', status: 'in_progress' },
      { userId: uid, title: 'DBMS Unit 3 — Normalization', subject: 'DBMS', type: 'Quiz', dateLabel: 'Jan 2', status: 'not_started' },
      { userId: uid, title: 'ML Regression — Problem set', subject: 'ML', type: 'Practice test', dateLabel: 'Dec 21', score: 84, status: 'review' },
      { userId: uid, title: 'DSA Past paper — 2025', subject: 'DSA', type: 'Past paper', dateLabel: 'Jan 4', status: 'not_started' },
    ])
  }

  if ((await TutorThread.countDocuments({ userId: uid })) === 0) {
    await TutorThread.insertMany([
      {
        userId: uid,
        title: 'BST Inorder & Balance',
        subject: 'DSA',
        group: 'Today',
        messages: [
          { role: 'user', time: '11:02', text: 'Why does an inorder traversal of a BST come out sorted?' },
          { role: 'assistant', time: '11:02', text: 'Inorder visits left subtree → node → right subtree. In a Binary Search Tree every value in the left subtree is smaller and every value in the right is larger, so each node is emitted after everything smaller and before everything larger — sorted by construction.' },
          { role: 'user', time: '11:04', text: 'And if the tree is unbalanced?' },
          {
            role: 'assistant',
            time: '11:04',
            text: 'The order is still sorted — balance only changes cost. A skewed tree degrades to O(n) per operation instead of O(log n), which is why self-balancing trees like AVL and Red-Black exist.',
            code: `void inorder(Node* root) {\n  if (!root) return;\n  inorder(root->left);\n  cout << root->val << " ";\n  inorder(root->right);\n}`,
          },
        ],
      },
      {
        userId: uid,
        title: 'Dynamic Programming Basics',
        subject: 'DSA',
        group: 'Today',
        messages: [
          { role: 'user', time: '09:18', text: 'Explain dynamic programming with a simple example.' },
          {
            role: 'assistant',
            time: '09:18',
            text: 'Dynamic programming caches overlapping subproblems instead of recomputing them. Fibonacci drops from O(2ⁿ) down to O(n) with memoisation.',
            code: `int fib(int n, vector<int>& memo) {\n  if (n <= 1) return n;\n  if (memo[n] != -1) return memo[n];\n  return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);\n}`,
          },
        ],
      },
    ])
  }

  if ((await Report.countDocuments({ userId: uid })) === 0) {
    await Report.insertMany([
      {
        userId: uid,
        title: 'Weekly Learning',
        range: 'Dec 21 – Dec 27, 2026',
        date: 'Dec 27, 2026',
        pages: 8,
        featured: true,
        headline: 'You finished 24 of 27 planned tasks and raised DSA mastery from 71% to 92%.',
        tasksCompleted: 24,
        tasksPlanned: 27,
        accuracy: 84,
        focusHours: 9.4,
      },
      { userId: uid, title: 'Baseline assessment report', date: 'Dec 22, 2026', pages: 4, tasksCompleted: 6, tasksPlanned: 6, accuracy: 71, focusHours: 2.8 },
      { userId: uid, title: 'Linked lists mastery report', date: 'Dec 26, 2026', pages: 6, tasksCompleted: 11, tasksPlanned: 12, accuracy: 92, focusHours: 4.1 },
      { userId: uid, title: 'Mid-plan progress report', date: 'Dec 27, 2026', pages: 5, tasksCompleted: 7, tasksPlanned: 9, accuracy: 78, focusHours: 2.5 },
    ])
  }

  console.log('[seed] Arc MongoDB collections verified & seeded.')
}

import { fileURLToPath } from 'node:url'
import path from 'node:path'

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isDirectRun) {
  connectDB()
    .then(() => seedIfEmpty())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed] Failed:', err)
      process.exit(1)
    })
}
