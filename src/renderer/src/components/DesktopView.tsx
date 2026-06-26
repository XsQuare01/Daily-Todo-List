import { useState, useEffect, type ComponentProps } from 'react'
import { X, ChevronLeft, ChevronRight, Search, ArrowUpDown, HelpCircle } from 'lucide-react'
import { TodoList } from './TodoList'
import { AddTodoInput } from './AddTodoInput'
import { HelpPanel } from './HelpPanel'
import { FILTERS, groupImportant } from '../lib/filters'
import { SORT_LABELS } from '../lib/sort'
import { formatDate, formatElapsed } from '../lib/date'
import { cn } from '../lib/utils'
import type { FilterType, SortType, Todo, TodoStatus } from '../types/todo'

const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export interface DesktopViewProps {
  todos: Todo[]
  counts: { pending: number; doing: number; important: number; completed: number }
  activeFilter: FilterType
  onChangeFilter: (f: FilterType) => void
  selectedDate: string
  onPrevDate: () => void
  onNextDate: () => void
  today: string
  activeTag: string | null
  onChangeTag: (tag: string | null) => void
  allTags: string[]
  searchQuery: string
  onChangeSearch: (q: string) => void
  sortType: SortType
  onCycleSort: () => void
  onAdd: (title: string, tags?: string[]) => void
  focusAddSignal: number
  // selection
  selectedIds: string[]
  onToggleSelect: (id: string) => void
  onSelectAll: (ids: string[]) => void
  onClearSelection: () => void
  onBulkComplete: () => void
  onBulkImportant: (next: boolean) => void
  onBulkDelete: () => void
  // shared TodoList handlers
  listProps: Omit<
    ComponentProps<typeof TodoList>,
    'todos' | 'selectable' | 'selectedIds' | 'onToggleSelect'
  >
  // Focus Session
  focusedTodo: Todo | null
  focusCandidates: Todo[]
  activeTimerId: string | null
  onToggleTimer: (id: string) => void
  onSetStatus: (id: string, status: TodoStatus) => void
  onSetFocused: (id: string | null) => void
  getDisplayElapsed: (t: Todo) => number
  onClose: () => void
}

function badgeFor(
  key: FilterType,
  counts: { pending: number; doing: number; important: number; completed: number }
): number | null {
  if (key === 'all') return counts.pending
  if (key === 'doing') return counts.doing
  if (key === 'important') return counts.important
  if (key === 'completed') return counts.completed
  return null
}

export function DesktopView(props: DesktopViewProps): React.JSX.Element {
  const {
    todos,
    counts,
    activeFilter,
    onChangeFilter,
    selectedDate,
    onPrevDate,
    onNextDate,
    today,
    activeTag,
    onChangeTag,
    allTags,
    searchQuery,
    onChangeSearch,
    sortType,
    onCycleSort,
    onAdd,
    focusAddSignal,
    selectedIds,
    onToggleSelect,
    onSelectAll,
    onClearSelection,
    onBulkComplete,
    onBulkImportant,
    onBulkDelete,
    listProps,
    focusedTodo,
    focusCandidates,
    activeTimerId,
    onToggleTimer,
    onSetStatus,
    onSetFocused,
    getDisplayElapsed,
    onClose,
  } = props

  const [helpOpen, setHelpOpen] = useState(false)
  const [focusCollapsed, setFocusCollapsed] = useState(
    () => localStorage.getItem('desktopFocusCollapsed') !== 'false'
  )
  useEffect(() => {
    localStorage.setItem('desktopFocusCollapsed', String(focusCollapsed))
  }, [focusCollapsed])
  const isToday = selectedDate === today
  const grouped = activeFilter !== 'important' && activeFilter !== 'completed'
  const groups = grouped ? groupImportant(todos) : null

  const sharedListProps = {
    selectable: true as const,
    selectedIds,
    onToggleSelect,
    ...listProps,
  }

  return (
    <div className="grain relative w-full h-full overflow-hidden app-surface text-zinc-100 font-sans">
      <div className="h-full flex flex-col">
        <div
          style={drag}
          className="shrink-0 border-b border-white/[0.12] bg-white/[0.02] px-8 py-5 flex items-start gap-6"
        >
          <div className="flex-1 min-w-0">
            <div className="text-[13px] uppercase tracking-[0.28em] text-teal-400/80 font-semibold">
              Desktop Workspace
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-100">
              Daily Todo 관리 화면
            </h1>
            <p className="mt-2 text-sm text-zinc-500 max-w-3xl">
              중요한 일과 아직 남은 일을 빠르게 훑고 정리하는 큰 관리 화면입니다.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 min-w-[420px]" style={noDrag}>
            <div className="rounded-xl border border-white/[0.14] bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">Pending</div>
              <div className="mt-2 text-2xl font-semibold text-zinc-100 font-mono tabular-nums">{counts.pending}</div>
            </div>
            <div className="rounded-xl border border-white/[0.14] bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">Important</div>
              <div className="mt-2 text-2xl font-semibold text-zinc-100 font-mono tabular-nums">{counts.important}</div>
            </div>
            <div className="rounded-xl border border-white/[0.14] bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">Completed</div>
              <div className="mt-2 text-2xl font-semibold text-zinc-100 font-mono tabular-nums">{counts.completed}</div>
            </div>
          </div>

          <button
            style={noDrag}
            onClick={onClose}
            aria-label="닫기"
            className="relative size-8 mt-1 flex items-center justify-center rounded-lg text-zinc-600 hover:text-red-400 hover:bg-white/[0.04] active:scale-[0.96]"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-[280px_minmax(0,1fr)] gap-6 px-8 py-6">
          <aside className="rounded-[18px] border border-white/[0.14] bg-white/[0.03] p-4 flex flex-col gap-4 overflow-hidden">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500 mb-3">보기</div>
              <nav aria-label="보기" className="flex flex-col gap-2">
                {FILTERS.map(({ key, label, Icon }) => {
                  const badge = badgeFor(key, counts)
                  return (
                    <button
                      key={key}
                      style={noDrag}
                      onClick={() => onChangeFilter(key)}
                      aria-label={label}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors',
                        activeFilter === key
                          ? 'bg-white/[0.07] border-teal-300/55 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                          : 'border-white/[0.12] text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.03] hover:border-white/[0.22]'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon size={13} />
                        <span className="text-sm font-medium">{label}</span>
                      </span>
                      {badge != null && (
                        <span className="text-xs font-mono tabular-nums text-zinc-400">{badge}</span>
                      )}
                    </button>
                  )
                })}
              </nav>
            </div>

            <div className="rounded-xl border border-white/[0.14] bg-white/[0.02] p-4 space-y-4">
              <button
                onClick={() => setFocusCollapsed((v) => !v)}
                style={noDrag}
                className="text-[11px] uppercase tracking-[0.2em] text-zinc-500 hover:text-zinc-300"
              >
                Focus Session {focusCollapsed ? '▸' : '▾'}
              </button>
              {!focusCollapsed && (
                <>
                  <div>
                    {focusedTodo ? (
                      <>
                        <div className="mt-2 text-base font-semibold text-zinc-100 leading-snug">{focusedTodo.title}</div>
                        <div className="mt-2 flex items-center gap-2 flex-wrap text-xs text-zinc-400">
                          <span className="px-2 py-1 rounded-md border border-white/[0.12] bg-white/[0.03] tabular-nums">
                            {activeTimerId === focusedTodo.id ? '진행 중' : '대기 중'}
                          </span>
                          <span className="px-2 py-1 rounded-md border border-white/[0.12] bg-white/[0.03] font-mono tabular-nums">
                            {formatElapsed(getDisplayElapsed(focusedTodo))}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            style={noDrag}
                            onClick={() => onToggleTimer(focusedTodo.id)}
                            className="rounded-md border border-teal-300/50 bg-teal-400/10 px-3 py-2 text-xs font-medium text-teal-200 hover:bg-teal-400/16"
                          >
                            {activeTimerId === focusedTodo.id ? '세션 일시정지' : '세션 시작'}
                          </button>
                          <button
                            style={noDrag}
                            onClick={() => onSetStatus(focusedTodo.id, 'done')}
                            className="rounded-md border border-white/[0.14] bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-white/[0.24]"
                          >
                            완료 처리
                          </button>
                          <button
                            style={noDrag}
                            onClick={() => onSetFocused(null)}
                            className="rounded-md border border-white/[0.12] px-3 py-2 text-xs text-zinc-400 hover:text-zinc-200 hover:border-white/[0.22]"
                          >
                            선택 해제
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-zinc-500">집중할 작업을 하나 선택해 세션을 시작하세요.</p>
                    )}
                  </div>

                  {focusCandidates.length > 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500 mb-2">Suggested</div>
                      <div className="flex flex-col gap-2">
                        {focusCandidates.map((todo) => (
                          <button
                            key={todo.id}
                            style={noDrag}
                            onClick={() => onSetFocused(todo.id)}
                            className={cn(
                              'rounded-lg border px-3 py-2 text-left transition-colors',
                              focusedTodo?.id === todo.id
                                ? 'border-teal-300/55 bg-teal-400/10'
                                : 'border-white/[0.1] bg-white/[0.02] hover:border-white/[0.22] hover:bg-white/[0.04]'
                            )}
                          >
                            <div className="text-sm text-zinc-100 truncate">{todo.title}</div>
                            <div className="mt-1 text-[11px] text-zinc-500">
                              {todo.important ? 'Important' : 'Pending'}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="rounded-xl border border-white/[0.14] bg-white/[0.02] p-4">
              <div className="text-[11px] uppercase tracking-[0.2em] text-zinc-500">Today</div>
              <div className="mt-2 text-base font-medium text-zinc-100">{formatDate(today)}</div>
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                작업 추가와 상세 수정은 오른쪽 리스트에서 바로 처리할 수 있습니다.
              </p>
            </div>
          </aside>

          <section className="min-w-0 min-h-0 rounded-[18px] border border-white/[0.14] bg-[#0c0f14] shadow-[0_30px_80px_rgba(0,0,0,0.28)] flex flex-col overflow-hidden">
            <div className="shrink-0 px-6 py-4 border-b border-white/[0.12] bg-white/[0.02] flex items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="text-[12px] uppercase tracking-[0.24em] text-zinc-500">Overview</div>
                <div className="mt-1 text-xl font-semibold text-zinc-100">할 일 목록</div>
                <p className="mt-2 text-sm text-zinc-500">
                  왼쪽 보기에서 원하는 목록을 선택하고 큰 화면에서 정리하세요.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 mt-1" style={noDrag}>
                <button
                  onClick={onCycleSort}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs transition-colors',
                    sortType !== 'manual'
                      ? 'border-teal-300/40 bg-teal-400/10 text-teal-300'
                      : 'border-white/[0.12] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.22]'
                  )}
                >
                  <ArrowUpDown size={12} />
                  {SORT_LABELS[sortType]}
                </button>
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
                  <input
                    value={searchQuery}
                    onChange={(e) => onChangeSearch(e.target.value)}
                    placeholder="검색..."
                    className="bg-white/[0.04] border border-white/[0.06] rounded-lg pl-7 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-teal-500/40 w-40"
                  />
                </div>
                <button
                  onClick={() => setHelpOpen(true)}
                  aria-label="도움말"
                  className="size-8 flex items-center justify-center rounded-lg border border-white/[0.12] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.22]"
                >
                  <HelpCircle size={14} />
                </button>
              </div>
            </div>

            {activeFilter === 'today' && (
              <div className="shrink-0 px-6 py-3 border-b border-white/[0.08] bg-white/[0.015] flex items-center gap-2">
                <button
                  style={noDrag}
                  onClick={onPrevDate}
                  className="size-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] active:scale-[0.96]"
                >
                  <ChevronLeft size={15} />
                </button>
                <div className="flex-1 flex items-center justify-center gap-2">
                  <span className={cn('text-sm tracking-wide', isToday ? 'text-zinc-100' : 'text-zinc-400')}>
                    {formatDate(selectedDate)}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-600">{selectedDate}</span>
                  {isToday && (
                    <span className="text-[10px] tracking-widest uppercase text-teal-400 font-semibold px-1.5 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20">
                      오늘
                    </span>
                  )}
                </div>
                <button
                  style={noDrag}
                  onClick={onNextDate}
                  className="size-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] active:scale-[0.96]"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            )}

            {activeFilter === 'tag' && (
              <div className="shrink-0 px-6 py-3 border-b border-white/[0.08] bg-white/[0.015] flex flex-wrap gap-1.5 min-h-[48px] content-center">
                {allTags.length === 0 ? (
                  <span className="text-xs text-zinc-600 self-center">태그가 없습니다</span>
                ) : (
                  allTags.map((tag) => (
                    <button
                      key={tag}
                      style={noDrag}
                      onClick={() => onChangeTag(activeTag === tag ? null : tag)}
                      className={cn(
                        'text-xs px-2 py-1 rounded-full border transition-colors',
                        activeTag === tag
                          ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                          : 'bg-white/[0.03] text-zinc-400 border-white/[0.06] hover:text-zinc-200 hover:border-white/[0.1]'
                      )}
                    >
                      #{tag}
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="shrink-0 px-6 py-3 border-b border-white/[0.08] bg-white/[0.015] flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">{todos.length}개 항목</div>
              <button
                style={noDrag}
                onClick={() => onSelectAll(todos.map((t) => t.id))}
                className="rounded-md border border-white/[0.12] px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200 hover:border-white/[0.24]"
              >
                모두 선택
              </button>
            </div>

            {selectedIds.length > 0 && (
              <div className="shrink-0 px-6 py-3 border-b border-white/[0.08] bg-white/[0.025] flex items-center gap-2 flex-wrap">
                <span className="text-sm text-zinc-200 font-medium">{selectedIds.length}개 선택됨</span>
                <button style={noDrag} onClick={onBulkComplete} className="rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-zinc-200 hover:border-white/[0.24]">완료 처리</button>
                <button style={noDrag} onClick={() => onBulkImportant(true)} className="rounded-md border border-amber-300/40 px-3 py-1.5 text-xs text-amber-200 hover:bg-amber-400/10">중요로 표시</button>
                <button style={noDrag} onClick={() => onBulkImportant(false)} className="rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-zinc-300 hover:border-white/[0.24]">중요 해제</button>
                <button style={noDrag} onClick={onBulkDelete} className="rounded-md border border-red-300/30 px-3 py-1.5 text-xs text-red-200 hover:bg-red-400/10">삭제</button>
                <button style={noDrag} onClick={onClearSelection} className="ml-auto rounded-md border border-white/[0.12] px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 hover:border-white/[0.24]">선택 해제</button>
              </div>
            )}

            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">
              {grouped && groups ? (
                <>
                  <div className="shrink-0 px-6 pt-4 pb-2 flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-[0.24em] text-amber-300/80">중요</span>
                    <span className="text-xs tabular-nums text-zinc-500">{groups.important.length}</span>
                    <div className="flex-1 border-t border-white/[0.06]" />
                  </div>
                  <TodoList todos={groups.important} {...sharedListProps} />
                  <div className="shrink-0 px-6 pt-4 pb-2 flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-[0.24em] text-zinc-500">일반</span>
                    <span className="text-xs tabular-nums text-zinc-500">{groups.general.length}</span>
                    <div className="flex-1 border-t border-white/[0.06]" />
                  </div>
                  <TodoList todos={groups.general} {...sharedListProps} />
                </>
              ) : (
                <TodoList todos={todos} {...sharedListProps} />
              )}
            </div>

            {activeFilter !== 'completed' && (
              <div className="shrink-0">
                <AddTodoInput focusSignal={focusAddSignal} onAdd={onAdd} />
              </div>
            )}
          </section>
        </div>
      </div>

      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
