import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTodos } from './useTodos'

const mockGetTodos = vi.fn()
const mockSaveTodos = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(window, 'api', {
    value: { getTodos: mockGetTodos, saveTodos: mockSaveTodos },
    writable: true,
  })
})

describe('useTodos', () => {
  it('loads todos from api on mount', async () => {
    const initial = [{ id: '1', title: 'Test', status: 'todo', important: false, createdAt: '2026-04-09' }]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    expect(mockGetTodos).toHaveBeenCalledOnce()
    expect(result.current.todos).toHaveLength(1)
    expect(result.current.todos[0].title).toBe('Test')
  })

  it('addTodo creates a new todo and saves', async () => {
    mockGetTodos.mockResolvedValue('[]')
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.addTodo('New task')
    })

    expect(result.current.todos).toHaveLength(1)
    expect(result.current.todos[0].title).toBe('New task')
    expect(result.current.todos[0].status).toBe('todo')
    expect(mockSaveTodos).toHaveBeenCalledOnce()
  })

  it('setStatus updates status and saves', async () => {
    const initial = [{ id: '1', title: 'Test', status: 'todo', important: false, createdAt: '2026-04-09' }]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.setStatus('1', 'done')
    })

    expect(result.current.todos[0].status).toBe('done')
    expect(mockSaveTodos).toHaveBeenCalledOnce()
  })

  it('toggleImportant flips important and saves', async () => {
    const initial = [{ id: '1', title: 'Test', status: 'todo', important: false, createdAt: '2026-04-09' }]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.toggleImportant('1')
    })

    expect(result.current.todos[0].important).toBe(true)
    expect(mockSaveTodos).toHaveBeenCalledOnce()
  })

  it('deleteTodo removes todo and saves', async () => {
    const initial = [{ id: '1', title: 'Test', status: 'todo', important: false, createdAt: '2026-04-09' }]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.deleteTodo('1')
    })

    expect(result.current.todos).toHaveLength(0)
    expect(mockSaveTodos).toHaveBeenCalledOnce()
  })

  it('setStatusForTodos marks multiple todos as done', async () => {
    const initial = [
      { id: '1', title: 'A', status: 'todo', important: false, createdAt: '2026-04-09' },
      { id: '2', title: 'B', status: 'todo', important: true, createdAt: '2026-04-09' },
    ]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.setStatusForTodos(['1', '2'], 'done')
    })

    expect(result.current.todos.every((todo) => todo.status === 'done')).toBe(true)
  })

  it('setImportantForTodos and deleteTodos update multiple todos', async () => {
    const initial = [
      { id: '1', title: 'A', status: 'todo', important: false, createdAt: '2026-04-09' },
      { id: '2', title: 'B', status: 'todo', important: false, createdAt: '2026-04-09' },
    ]
    mockGetTodos.mockResolvedValue(JSON.stringify(initial))
    mockSaveTodos.mockResolvedValue(undefined)

    const { result } = renderHook(() => useTodos())
    await act(async () => {})

    await act(async () => {
      result.current.setImportantForTodos(['1', '2'], true)
    })

    expect(result.current.todos.every((todo) => todo.important)).toBe(true)

    await act(async () => {
      result.current.deleteTodos(['1'])
    })

    expect(result.current.todos).toHaveLength(1)
    expect(result.current.todos[0].id).toBe('2')
  })
})
