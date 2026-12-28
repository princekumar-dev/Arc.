import crypto from 'node:crypto'

/**
 * Ported from TASKPILOT-AI dependency_manager.py & prioritizer.py:
 * Validates task DAGs (unique IDs, valid references, no cycles),
 * computes topological order, and computes SHA-256 canonical action hashes
 * for human-in-the-loop approval gates.
 */

export function validateTaskDAG(tasks) {
  const errors = []
  const byId = new Map()

  for (const t of tasks) {
    if (!t.taskId || !String(t.taskId).trim()) {
      errors.push('Every task must have a non-empty taskId.')
      continue
    }
    if (byId.has(t.taskId)) {
      errors.push(`Duplicate taskId: "${t.taskId}"`)
    }
    byId.set(t.taskId, t)
  }

  const inDegree = new Map()
  const adj = new Map()
  for (const id of byId.keys()) {
    inDegree.set(id, 0)
    adj.set(id, [])
  }

  for (const t of byId.values()) {
    for (const dep of t.dependsOn || []) {
      if (!byId.has(dep)) {
        errors.push(`Task "${t.taskId}" depends on missing task "${dep}".`)
      } else if (dep === t.taskId) {
        errors.push(`Task "${t.taskId}" cannot depend on itself.`)
      } else {
        adj.get(dep).push(t.taskId)
        inDegree.set(t.taskId, inDegree.get(t.taskId) + 1)
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, order: [] }
  }

  // Kahn's algorithm for topological order + cycle detection
  const queue = []
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id)
  }

  const order = []
  while (queue.length > 0) {
    const cur = queue.shift()
    order.push(cur)
    for (const next of adj.get(cur) || []) {
      const nd = inDegree.get(next) - 1
      inDegree.set(next, nd)
      if (nd === 0) queue.push(next)
    }
  }

  if (order.length !== byId.size) {
    return {
      valid: false,
      errors: ['Cycle detected in task dependency graph.'],
      order: [],
    }
  }

  return { valid: true, errors: [], order }
}

/**
 * Priority Score = 0.5 * Deadline Urgency + 0.3 * User Priority + 0.2 * Waiting Time
 */
export function computePriorityScore({ daysLeft = 7, userPriority = 'medium', waitingHours = 0 }) {
  const urgency = Math.max(0, Math.min(1, 1 - daysLeft / 14))
  const priorityMap = { low: 0.3, medium: 0.6, high: 1.0 }
  const userWeight = priorityMap[userPriority] ?? 0.6
  const waitingWeight = Math.max(0, Math.min(1, waitingHours / 24))
  return Number((0.5 * urgency + 0.3 * userWeight + 0.2 * waitingWeight).toFixed(3))
}

/**
 * Canonical SHA-256 hash for approval integrity verification.
 */
export function computeActionHash(payload) {
  const canonical = JSON.stringify(payload, Object.keys(payload).sort())
  return crypto.createHash('sha256').update(canonical).digest('hex')
}

/**
 * Simple deterministic keyword topic extractor for uploaded study materials.
 */
export function extractTopicsFromText(name = '', text = '') {
  const hay = `${name} ${text}`.toLowerCase()
  const dictionary = [
    ['linked list', 'Linked lists'],
    ['tree', 'Trees'],
    ['traversal', 'Traversals'],
    ['graph', 'Graphs'],
    ['dijkstra', 'Shortest path'],
    ['dynamic programming', 'Dynamic programming'],
    ['heap', 'Heaps'],
    ['regression', 'Regression'],
    ['classification', 'Classification'],
    ['normaliz', 'Normalization'],
    ['sql', 'SQL'],
    ['complexity', 'Complexity'],
    ['api', 'API design'],
  ]
  const found = []
  for (const [needle, label] of dictionary) {
    if (hay.includes(needle) && !found.includes(label)) found.push(label)
  }
  return found.length ? found.slice(0, 4) : ['Core concepts', 'Exam prep']
}
