import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DesktopView } from './DesktopView'
import type { Todo } from '../types/todo'

const noop = () => {}

// 도움말 패널이 열릴 때 단축키를 IPC로 조회한다.
beforeEach(() => {
  Object.defineProperty(window, 'api', {
    value: {
      getShortcuts: vi.fn().mockResolvedValue([
        { action: 'openDesktop', accelerator: 'Control+Shift+M', active: true },
      ]),
      setShortcut: vi.fn(),
      resetShortcuts: vi.fn(),
    },
    writable: true,
  })
})

function baseProps(over: Partial<React.ComponentProps<typeof DesktopView>> = {}) {
  const todos: Todo[] = [
    { id: 'a', title: '중요한 일', status: 'todo', important: true, createdAt: '2026-06-25' },
    { id: 'b', title: '보통 일', status: 'todo', important: false, createdAt: '2026-06-25' },
  ]
  return {
    todos, counts: { pending: 2, doing: 0, important: 1, completed: 0 },
    activeFilter: 'all' as const, onChangeFilter: vi.fn(),
    selectedDate: '2026-06-25', onPrevDate: noop, onNextDate: noop, today: '2026-06-25',
    activeTag: null, onChangeTag: noop, allTags: [],
    searchQuery: '', onChangeSearch: noop,
    sortType: 'manual' as const, onCycleSort: noop,
    onAdd: noop, focusAddSignal: 0,
    selectedIds: [], onToggleSelect: noop, onSelectAll: noop, onClearSelection: noop,
    onBulkComplete: noop, onBulkImportant: noop, onBulkDelete: noop,
    listProps: { getDisplayElapsed: () => 0, onSetStatus: noop, onToggleImportant: noop, onDelete: noop, onUpdateDescription: noop, onUpdateDueDate: noop, onUpdateTags: noop, onToggleTimer: noop, onResetTimer: noop, onUpdatePriority: noop, onUpdateLink: noop, onAddSubtask: noop, onToggleSubtask: noop, onDeleteSubtask: noop, onReorder: noop, activeTimerId: null },
    focusedTodo: null, focusCandidates: [], activeTimerId: null,
    onToggleTimer: noop, onSetStatus: noop, onSetFocused: noop, getDisplayElapsed: () => 0,
    onClose: noop,
    ...over,
  }
}

describe('DesktopView', () => {
  it('사이드바에 6개 보기를 모두 보여준다', () => {
    render(<DesktopView {...baseProps()} />)
    const nav = within(screen.getByRole('navigation', { name: '보기' }))
    for (const label of ['날짜', '전체', '진행중', '중요', '완료', '태그']) {
      expect(nav.getByRole('button', { name: new RegExp(label) })).toBeInTheDocument()
    }
  })
  it("사이드바에 '진행중' 보기와 배지를 보여준다", () => {
    render(<DesktopView {...baseProps({ counts: { pending: 2, doing: 1, important: 1, completed: 0 } })} />)
    const nav = within(screen.getByRole('navigation', { name: '보기' }))
    expect(nav.getByRole('button', { name: /진행중/ })).toBeInTheDocument()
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
    expect(await screen.findByText('Ctrl+Shift+M')).toBeInTheDocument()
  })
  it('오늘/날짜 보기에서 날짜 이동이 보인다', () => {
    render(<DesktopView {...baseProps({ activeFilter: 'today' })} />)
    expect(screen.getByText('2026-06-25')).toBeInTheDocument()
  })
  it('Focus Session은 기본 접힘이고 토글로 펼쳐진다', async () => {
    const focused = { id: 'a', title: '집중 작업', status: 'todo' as const, important: true, createdAt: '2026-06-25' }
    render(<DesktopView {...baseProps({ focusedTodo: focused, focusCandidates: [focused] })} />)
    expect(screen.queryByText('집중 작업')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Focus Session/ }))
    expect(screen.getAllByText('집중 작업').length).toBeGreaterThan(0)
  })
})
