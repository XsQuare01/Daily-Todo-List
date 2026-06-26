import { useState, useEffect } from 'react'
import { createTodo, loadTodos, persistTodos } from '../lib/todos-ipc'
import type { Todo, Priority, Subtask, TodoStatus } from '../types/todo'

export function useTodos() {
  const [todos, setTodos] = useState<Todo[]>([])

  useEffect(() => {
    loadTodos().then(setTodos)
  }, [])

  function save(updated: Todo[]) {
    setTodos(updated)
    void persistTodos(updated)
  }

  function addTodo(title: string, date?: string, tags?: string[]) {
    const newTodo = createTodo(title, date, tags)
    save([...todos, newTodo])
  }

  function setStatus(id: string, status: TodoStatus) {
    save(todos.map((t) => (t.id === id ? { ...t, status } : t)))
  }

  function toggleImportant(id: string) {
    save(todos.map((t) => (t.id === id ? { ...t, important: !t.important } : t)))
  }

  function deleteTodo(id: string) {
    save(todos.filter((t) => t.id !== id))
  }

  function setStatusForTodos(ids: string[], status: TodoStatus) {
    const idSet = new Set(ids)
    save(todos.map((t) => (idSet.has(t.id) ? { ...t, status } : t)))
  }

  function setImportantForTodos(ids: string[], important: boolean) {
    const idSet = new Set(ids)
    save(todos.map((t) => (idSet.has(t.id) ? { ...t, important } : t)))
  }

  function deleteTodos(ids: string[]) {
    const idSet = new Set(ids)
    save(todos.filter((t) => !idSet.has(t.id)))
  }

  function updateDescription(id: string, description: string) {
    save(todos.map((t) => (t.id === id ? { ...t, description } : t)))
  }

  function updateDueDate(id: string, dueDate: string) {
    save(todos.map((t) => (t.id === id ? { ...t, dueDate: dueDate || undefined } : t)))
  }

  function updateTags(id: string, tags: string[]) {
    save(todos.map((t) => (t.id === id ? { ...t, tags: tags.length > 0 ? tags : undefined } : t)))
  }

  function updateElapsed(id: string, elapsedMs: number) {
    save(todos.map((t) => (t.id === id ? { ...t, elapsedMs: elapsedMs > 0 ? elapsedMs : undefined } : t)))
  }

  function updatePriority(id: string, priority: Priority | undefined) {
    save(todos.map((t) => (t.id === id ? { ...t, priority } : t)))
  }

  function updateLink(id: string, link: string) {
    save(todos.map((t) => (t.id === id ? { ...t, link: link || undefined } : t)))
  }

  function addSubtask(id: string, title: string) {
    const sub: Subtask = { id: crypto.randomUUID(), title: title.trim(), completed: false }
    save(todos.map((t) => (t.id === id ? { ...t, subtasks: [...(t.subtasks ?? []), sub] } : t)))
  }

  function toggleSubtask(id: string, subtaskId: string) {
    save(
      todos.map((t) =>
        t.id === id
          ? { ...t, subtasks: t.subtasks?.map((s) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s)) }
          : t
      )
    )
  }

  function deleteSubtask(id: string, subtaskId: string) {
    save(
      todos.map((t) => {
        if (t.id !== id) return t
        const filtered = t.subtasks?.filter((s) => s.id !== subtaskId)
        return { ...t, subtasks: filtered && filtered.length > 0 ? filtered : undefined }
      })
    )
  }

  function reorderTodos(activeId: string, overId: string) {
    const oldIndex = todos.findIndex((t) => t.id === activeId)
    const newIndex = todos.findIndex((t) => t.id === overId)
    if (oldIndex === -1 || newIndex === -1) return
    const reordered = [...todos]
    const [item] = reordered.splice(oldIndex, 1)
    reordered.splice(newIndex, 0, item)
    save(reordered)
  }

  return {
    todos,
    addTodo,
    setStatus,
    toggleImportant,
    deleteTodo,
    setStatusForTodos,
    setImportantForTodos,
    deleteTodos,
    updateDescription,
    updateDueDate,
    updateTags,
    updateElapsed,
    updatePriority,
    updateLink,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    reorderTodos,
  }
}
