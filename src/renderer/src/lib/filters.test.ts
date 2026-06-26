import { describe, it, expect } from 'vitest'
import { selectTodos, groupImportant, type ViewParams } from './filters'
import type { Todo } from '../types/todo'

function todo(p: Partial<Todo> & { id: string }): Todo {
  return {
    title: p.id,
    status: 'todo',
    important: false,
    createdAt: '2026-06-25',
    ...p,
  }
}
const base: ViewParams = { filter: 'all', selectedDate: '2026-06-25', activeTag: null, searchQuery: '' }

describe('selectTodos', () => {
  const todos = [
    todo({ id: 'a', status: 'todo', important: true, createdAt: '2026-06-25', tags: ['work'] }),
    todo({ id: 'b', status: 'done', createdAt: '2026-06-24' }),
    todo({ id: 'c', status: 'todo', createdAt: '2026-06-24', description: 'buy milk' }),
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
  it('doing = status doing만', () => {
    const todos = [todo({ id: 'a', status: 'doing' }), todo({ id: 'b', status: 'todo' }), todo({ id: 'c', status: 'done' })]
    expect(selectTodos(todos, { ...base, filter: 'doing' }, 'manual').map(t => t.id)).toEqual(['a'])
  })
})

describe('groupImportant', () => {
  it('미완료 중요는 important, 나머지는 general, 순서 유지', () => {
    const todos = [
      todo({ id: 'a', important: false }),
      todo({ id: 'b', important: true }),
      todo({ id: 'c', important: true, status: 'done' }),
      todo({ id: 'd', important: true }),
    ]
    const g = groupImportant(todos)
    expect(g.important.map(t => t.id)).toEqual(['b', 'd'])
    expect(g.general.map(t => t.id)).toEqual(['a', 'c'])
  })
})
