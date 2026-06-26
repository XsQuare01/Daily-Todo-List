export interface Subtask {
  id: string
  title: string
  completed: boolean
}

export type Priority = 'high' | 'medium' | 'low'
export type TodoStatus = 'todo' | 'doing' | 'done'

export interface Todo {
  id: string
  title: string
  description?: string
  status: TodoStatus
  important: boolean
  createdAt: string // ISO date string, e.g. "2026-04-09"
  dueDate?: string    // ISO date string, e.g. "2026-04-15"
  tags?: string[]     // e.g. ["work", "urgent"]
  elapsedMs?: number  // total elapsed milliseconds from stopwatch
  priority?: Priority
  subtasks?: Subtask[]
  link?: string       // external URL (PR, issue, etc.)
}

export type FilterType = 'today' | 'all' | 'doing' | 'important' | 'completed' | 'tag'
export type SortType = 'manual' | 'priority' | 'dueDate' | 'createdAt'
