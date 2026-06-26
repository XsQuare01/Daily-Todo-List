import { getKSTToday } from './date'
import type { Todo, TodoStatus } from '../types/todo'

const VALID_STATUS: readonly TodoStatus[] = ['todo', 'doing', 'done']

function normalizeTodo(raw: Todo & { completed?: boolean; status?: unknown }): Todo {
  const { completed, status, ...rest } = raw
  if (typeof status === 'string' && VALID_STATUS.includes(status as TodoStatus)) {
    return { ...rest, status: status as TodoStatus }
  }
  return { ...rest, status: completed === true ? 'done' : 'todo' }
}

export function parseTodosJson(json: string): Todo[] {
  try {
    const arr = JSON.parse(json) as Array<Todo & { completed?: boolean }>
    return arr.map(normalizeTodo)
  } catch {
    return []
  }
}

export async function loadTodos(): Promise<Todo[]> {
  const json = await window.api.getTodos()
  return parseTodosJson(json)
}

export function subscribeTodos(callback: (todos: Todo[]) => void): () => void {
  return window.api.onTodosUpdated((json) => {
    callback(parseTodosJson(json))
  })
}

export function persistTodos(todos: Todo[]): Promise<void> {
  return window.api.saveTodos(JSON.stringify(todos))
}

export function createTodo(title: string, date = getKSTToday(), tags?: string[]): Todo {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    status: 'todo',
    important: false,
    createdAt: date,
    ...(tags && tags.length > 0 ? { tags } : {}),
  }
}
