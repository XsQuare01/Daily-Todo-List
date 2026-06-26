import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TodoItem } from './TodoItem'
import type { Todo } from '../types/todo'

function mk(overrides: Partial<Todo> = {}): Todo {
  return {
    id: '1',
    title: '테스트 할 일',
    status: 'todo',
    important: false,
    createdAt: '2026-04-09',
    ...overrides,
  }
}

const defaultProps = {
  isTimerActive: false,
  displayElapsed: 0,
  onSetStatus: vi.fn(),
  onToggleImportant: vi.fn(),
  onDelete: vi.fn(),
  onUpdateDescription: vi.fn(),
  onUpdateDueDate: vi.fn(),
  onUpdateTags: vi.fn(),
  onToggleTimer: vi.fn(),
  onResetTimer: vi.fn(),
  onUpdatePriority: vi.fn(),
  onUpdateLink: vi.fn(),
  onAddSubtask: vi.fn(),
  onToggleSubtask: vi.fn(),
  onDeleteSubtask: vi.fn(),
}

function props(overrides: Partial<typeof defaultProps & { todo: Todo }> = {}) {
  const { todo: todoOverride, ...rest } = overrides
  return {
    todo: todoOverride ?? mk(),
    ...defaultProps,
    ...rest,
  }
}

const todo = mk()

describe('TodoItem', () => {
  it('renders the todo title', () => {
    render(<TodoItem todo={todo} {...defaultProps} />)
    expect(screen.getByText('테스트 할 일')).toBeInTheDocument()
  })

  it('calls onSetStatus when status button clicked (todo → doing)', async () => {
    const onSetStatus = vi.fn()
    render(<TodoItem {...props({ todo: mk({ id: '1', status: 'todo' }), onSetStatus })} />)
    await userEvent.click(screen.getByRole('button', { name: /상태/ }))
    expect(onSetStatus).toHaveBeenCalledWith('1', 'doing')
  })

  it('접힌 행 상태 버튼: todo→doing 순환', async () => {
    const onSetStatus = vi.fn()
    render(<TodoItem {...props({ todo: mk({ id: '1', status: 'todo' }), onSetStatus })} />)
    await userEvent.click(screen.getByRole('button', { name: /상태/ }))
    expect(onSetStatus).toHaveBeenCalledWith('1', 'doing')
  })

  it('doing 항목 클릭 → done', async () => {
    const onSetStatus = vi.fn()
    render(<TodoItem {...props({ todo: mk({ id: '1', status: 'doing' }), onSetStatus })} />)
    await userEvent.click(screen.getByRole('button', { name: /상태/ }))
    expect(onSetStatus).toHaveBeenCalledWith('1', 'done')
  })

  it('펼침 세그먼트로 진행중 직접 지정', async () => {
    const onSetStatus = vi.fn()
    render(<TodoItem {...props({ todo: mk({ id: '1', status: 'todo' }), onSetStatus })} />)
    await userEvent.click(screen.getByRole('button', { name: mk({ id: '1' }).title }))
    await userEvent.click(screen.getByRole('button', { name: '진행중' }))
    expect(onSetStatus).toHaveBeenCalledWith('1', 'doing')
  })

  it('doing 항목은 진행중 시각 표시', () => {
    render(<TodoItem {...props({ todo: mk({ id: '1', status: 'doing' }) })} />)
    expect(screen.getByRole('button', { name: /상태: 진행중/ })).toBeInTheDocument()
  })

  it('shows line-through when done', () => {
    render(<TodoItem todo={{ ...todo, status: 'done' }} {...defaultProps} />)
    expect(screen.getByText('테스트 할 일')).toHaveClass('line-through')
  })

  it('calls onDelete when delete button clicked', async () => {
    const onDelete = vi.fn()
    render(<TodoItem todo={todo} {...defaultProps} onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: /삭제/i }))
    expect(onDelete).toHaveBeenCalledWith('1')
  })

  it('calls onToggleImportant when star button clicked', async () => {
    const onToggleImportant = vi.fn()
    render(<TodoItem todo={todo} {...defaultProps} onToggleImportant={onToggleImportant} />)
    await userEvent.click(screen.getByRole('button', { name: /중요/i }))
    expect(onToggleImportant).toHaveBeenCalledWith('1')
  })

  it('calls onToggleSelect when selection checkbox clicked', async () => {
    const onToggleSelect = vi.fn()
    render(<TodoItem todo={todo} {...defaultProps} selectable selected={false} onToggleSelect={onToggleSelect} />)
    await userEvent.click(screen.getByRole('button', { name: /선택/i }))
    expect(onToggleSelect).toHaveBeenCalledWith('1')
  })

  it('expands description textarea when title is clicked', async () => {
    render(<TodoItem todo={todo} {...defaultProps} />)
    await userEvent.click(screen.getByText('테스트 할 일'))
    expect(screen.getByPlaceholderText('메모 추가...')).toBeInTheDocument()
  })

  it('calls onUpdateDescription on textarea blur', async () => {
    const onUpdateDescription = vi.fn()
    render(<TodoItem todo={todo} {...defaultProps} onUpdateDescription={onUpdateDescription} />)
    await userEvent.click(screen.getByText('테스트 할 일'))
    const textarea = screen.getByPlaceholderText('메모 추가...')
    await userEvent.type(textarea, '설명 내용')
    await userEvent.tab()
    expect(onUpdateDescription).toHaveBeenCalledWith('1', '설명 내용')
  })
})
