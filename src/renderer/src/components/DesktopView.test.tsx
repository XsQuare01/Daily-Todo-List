import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DesktopView } from './DesktopView'
import type { Todo } from '../types/todo'

const noop = () => {}
function baseProps(over: Partial<React.ComponentProps<typeof DesktopView>> = {}) {
  const todos: Todo[] = [
    { id: 'a', title: '중요한 일', completed: false, important: true, createdAt: '2026-06-25' },
    { id: 'b', title: '보통 일', completed: false, important: false, createdAt: '2026-06-25' },
  ]
  return {
    todos, counts: { pending: 2, important: 1, completed: 0 },
    activeFilter: 'all' as const, onChangeFilter: vi.fn(),
    selectedDate: '2026-06-25', onPrevDate: noop, onNextDate: noop, today: '2026-06-25',
    activeTag: null, onChangeTag: noop, allTags: [],
    searchQuery: '', onChangeSearch: noop,
    sortType: 'manual' as const, onCycleSort: noop,
    onAdd: noop, focusAddSignal: 0,
    selectedIds: [], onToggleSelect: noop, onSelectAll: noop, onClearSelection: noop,
    onBulkComplete: noop, onBulkImportant: noop, onBulkDelete: noop,
    listProps: { getDisplayElapsed: () => 0, onToggleComplete: noop, onToggleImportant: noop, onDelete: noop, onUpdateDescription: noop, onUpdateDueDate: noop, onUpdateTags: noop, onToggleTimer: noop, onResetTimer: noop, onUpdatePriority: noop, onUpdateLink: noop, onAddSubtask: noop, onToggleSubtask: noop, onDeleteSubtask: noop, onReorder: noop, activeTimerId: null },
    focusedTodo: null, focusCandidates: [], activeTimerId: null,
    onToggleTimer: noop, onToggleComplete: noop, onSetFocused: noop, getDisplayElapsed: () => 0,
    onClose: noop,
    ...over,
  }
}

describe('DesktopView', () => {
  it('사이드바에 5개 보기를 모두 보여준다', () => {
    render(<DesktopView {...baseProps()} />)
    const nav = within(screen.getByRole('navigation', { name: '보기' }))
    for (const label of ['날짜', '전체', '중요', '완료', '태그']) {
      expect(nav.getByRole('button', { name: new RegExp(label) })).toBeInTheDocument()
    }
  })
  it('보기 클릭 시 onChangeFilter 호출', async () => {
    const onChangeFilter = vi.fn()
    render(<DesktopView {...baseProps({ onChangeFilter })} />)
    const nav = within(screen.getByRole('navigation', { name: '보기' }))
    await userEvent.click(nav.getByRole('button', { name: /완료/ }))
    expect(onChangeFilter).toHaveBeenCalledWith('completed')
  })
  it('? 버튼으로 도움말이 열린다', async () => {
    render(<DesktopView {...baseProps()} />)
    await userEvent.click(screen.getByRole('button', { name: '도움말' }))
    expect(screen.getByText('Ctrl+Shift+M')).toBeInTheDocument()
  })
  it('오늘/날짜 보기에서 날짜 이동이 보인다', () => {
    render(<DesktopView {...baseProps({ activeFilter: 'today' })} />)
    expect(screen.getByText('2026-06-25')).toBeInTheDocument()
  })
  it('Focus Session은 기본 접힘이고 토글로 펼쳐진다', async () => {
    const focused = { id: 'a', title: '집중 작업', completed: false, important: true, createdAt: '2026-06-25' }
    render(<DesktopView {...baseProps({ focusedTodo: focused, focusCandidates: [focused] })} />)
    expect(screen.queryByText('집중 작업')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Focus Session/ }))
    expect(screen.getAllByText('집중 작업').length).toBeGreaterThan(0)
  })
})
