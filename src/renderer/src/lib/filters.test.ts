import { describe, it, expect } from 'vitest'
import { selectTodos, type ViewParams } from './filters'
import type { Todo } from '../types/todo'

function todo(p: Partial<Todo> & { id: string }): Todo {
  return {
    id: p.id,
    title: p.title ?? p.id,
    completed: p.completed ?? false,
    important: p.important ?? false,
    createdAt: p.createdAt ?? '2026-06-25',
    ...p,
  }
}
const base: ViewParams = { filter: 'all', selectedDate: '2026-06-25', activeTag: null, searchQuery: '' }

describe('selectTodos', () => {
  const todos = [
    todo({ id: 'a', completed: false, important: true, createdAt: '2026-06-25', tags: ['work'] }),
    todo({ id: 'b', completed: true, createdAt: '2026-06-24' }),
    todo({ id: 'c', completed: false, createdAt: '2026-06-24', description: 'buy milk' }),
  ]

  it('all = 미완료만', () => {
    expect(selectTodos(todos, { ...base, filter: 'all' }, 'manual').map(t => t.id)).toEqual(['a', 'c'])
  })
  it('important = 미완료 & 중요', () => {
    expect(selectTodos(todos, { ...base, filter: 'important' }, 'manual').map(t => t.id)).toEqual(['a'])
  })
  it('completed = 완료만', () => {
    expect(selectTodos(todos, { ...base, filter: 'completed' }, 'manual').map(t => t.id)).toEqual(['b'])
  })
  it('today = 선택 날짜의 createdAt', () => {
    expect(selectTodos(todos, { ...base, filter: 'today', selectedDate: '2026-06-24' }, 'manual').map(t => t.id)).toEqual(['b', 'c'])
  })
  it('tag = 미완료 & 해당 태그', () => {
    expect(selectTodos(todos, { ...base, filter: 'tag', activeTag: 'work' }, 'manual').map(t => t.id)).toEqual(['a'])
  })
  it('검색은 보기를 무시하고 제목/설명/태그 부분일치', () => {
    expect(selectTodos(todos, { ...base, filter: 'completed', searchQuery: 'milk' }, 'manual').map(t => t.id)).toEqual(['c'])
  })
})
