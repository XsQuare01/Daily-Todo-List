import { describe, it, expect } from 'vitest'
import { parseTodosJson } from './todos-ipc'

describe('parseTodosJson migration', () => {
  it('completed:true → status done, completed 제거', () => {
    const [t] = parseTodosJson(JSON.stringify([{ id: '1', title: 'a', completed: true, important: false, createdAt: '2026-06-26' }]))
    expect(t.status).toBe('done')
    expect((t as { completed?: boolean }).completed).toBeUndefined()
  })
  it('completed:false → status todo', () => {
    const [t] = parseTodosJson(JSON.stringify([{ id: '1', title: 'a', completed: false, important: false, createdAt: '2026-06-26' }]))
    expect(t.status).toBe('todo')
  })
  it('유효 status 있으면 보존(completed 동시 존재 시 status 우선)', () => {
    const [t] = parseTodosJson(JSON.stringify([{ id: '1', title: 'a', status: 'doing', completed: true, important: false, createdAt: '2026-06-26' }]))
    expect(t.status).toBe('doing')
    expect((t as { completed?: boolean }).completed).toBeUndefined()
  })
  it('무효 status → completed 폴백, 없으면 todo', () => {
    const [a] = parseTodosJson(JSON.stringify([{ id: '1', title: 'a', status: 'pending', completed: true, important: false, createdAt: '2026-06-26' }]))
    expect(a.status).toBe('done')
    const [b] = parseTodosJson(JSON.stringify([{ id: '2', title: 'b', important: false, createdAt: '2026-06-26' }]))
    expect(b.status).toBe('todo')
  })
  it('깨진 JSON → 빈 배열', () => {
    expect(parseTodosJson('nope')).toEqual([])
  })
})
