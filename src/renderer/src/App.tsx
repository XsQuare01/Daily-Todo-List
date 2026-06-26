import { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import {
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowUpDown,
  CircleHelp,
} from 'lucide-react'
import { TodoList } from './components/TodoList'
import { AddTodoInput } from './components/AddTodoInput'
import { DesktopView } from './components/DesktopView'
import { HelpPanel } from './components/HelpPanel'
import { useTodos } from './hooks/useTodos'
import { FILTERS, selectTodos } from './lib/filters'
import { sortTodos, SORT_LABELS, SORT_CYCLE } from './lib/sort'
import { formatDate, getKSTToday, offsetDate } from './lib/date'
import { cn } from './lib/utils'
import type { FilterType, SortType, TodoStatus } from './types/todo'

const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

interface AppProps {
  mode?: 'popup' | 'desktop'
}

export default function App({ mode = 'popup' }: AppProps) {
  const [activeFilter, setActiveFilter] = useState<FilterType>(() =>
    mode === 'desktop'
      ? ((localStorage.getItem('desktopFilter') as FilterType) ?? 'today')
      : 'today'
  )
  const [selectedDate, setSelectedDate] = useState(getKSTToday)
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [focusedTodoId, setFocusedTodoId] = useState<string | null>(null)
  const [selectedTodoIds, setSelectedTodoIds] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [sortType, setSortType] = useState<SortType>(
    () => (localStorage.getItem('sortType') as SortType) ?? 'manual'
  )
  const isDesktop = mode === 'desktop'

  const {
    todos,
    addTodo,
    setStatus,
    toggleImportant,
    deleteTodo,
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
    setStatusForTodos,
    setImportantForTodos,
    deleteTodos,
  } = useTodos()

  // ── Stopwatch state ──
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null)
  const sessionStartRef = useRef(0)
  const [, tick] = useState(0)

  // Re-render every second while a timer is active
  useEffect(() => {
    if (!activeTimerId) return
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [activeTimerId])

  const pauseActiveTimer = useCallback(() => {
    if (!activeTimerId) return
    const delta = Date.now() - sessionStartRef.current
    const todo = todos.find((t) => t.id === activeTimerId)
    updateElapsed(activeTimerId, (todo?.elapsedMs ?? 0) + delta)
    setActiveTimerId(null)
  }, [activeTimerId, todos, updateElapsed])

  function toggleTimer(todoId: string) {
    if (activeTimerId === todoId) {
      pauseActiveTimer()
    } else {
      if (activeTimerId) pauseActiveTimer()
      setActiveTimerId(todoId)
      sessionStartRef.current = Date.now()
    }
  }

  function changeStatus(id: string, status: TodoStatus) {
    if (status === 'done' && activeTimerId === id) pauseActiveTimer()
    setStatus(id, status)
  }

  function handleResetTimer(id: string) {
    if (activeTimerId === id) setActiveTimerId(null)
    updateElapsed(id, 0)
  }

  function getDisplayElapsed(todo: typeof todos[number]): number {
    const base = todo.elapsedMs ?? 0
    if (activeTimerId === todo.id) {
      return base + (Date.now() - sessionStartRef.current)
    }
    return base
  }

  const [today, setToday] = useState(getKSTToday)
  const isToday = selectedDate === today

  useEffect(() => {
    localStorage.setItem('sortType', sortType)
  }, [sortType])

  useEffect(() => {
    if (isDesktop) localStorage.setItem('desktopFilter', activeFilter)
  }, [isDesktop, activeFilter])

  // Focus add input when main process sends app:focus-add (Ctrl+Shift+N)
  const [focusAddSignal, setFocusAddSignal] = useState(0)
  useEffect(() => {
    return window.api.onFocusAdd(() => setFocusAddSignal((n) => n + 1))
  }, [])

  useEffect(() => {
    window.api
      .getNetworkDate()
      .then((date) => {
        if (date && date !== today) {
          setToday(date)
          setSelectedDate(date)
        }
      })
      .catch(() => {
        /* stay on KST date */
      })
  }, [])

  const allTags = useMemo(() => {
    const tagSet = new Set<string>()
    todos.forEach((t) => t.tags?.forEach((tag) => tagSet.add(tag)))
    return Array.from(tagSet).sort()
  }, [todos])

  const counts = useMemo(
    () => ({
      pending: todos.filter((t) => t.status !== 'done').length,
      doing: todos.filter((t) => t.status === 'doing').length,
      important: todos.filter((t) => t.important && t.status !== 'done').length,
      completed: todos.filter((t) => t.status === 'done').length,
    }),
    [todos]
  )

  const pendingTodos = useMemo(
    () => sortTodos(todos.filter((t) => t.status !== 'done'), sortType),
    [todos, sortType]
  )
  const importantTodos = useMemo(
    () => sortTodos(todos.filter((t) => t.important && t.status !== 'done'), sortType),
    [todos, sortType]
  )
  const focusCandidates = useMemo(
    () => (importantTodos.length > 0 ? importantTodos : pendingTodos).slice(0, 5),
    [importantTodos, pendingTodos]
  )
  const focusedTodo = useMemo(() => {
    if (activeTimerId) {
      return todos.find((t) => t.id === activeTimerId) ?? null
    }
    if (focusedTodoId) {
      return todos.find((t) => t.id === focusedTodoId) ?? null
    }
    return focusCandidates[0] ?? null
  }, [activeTimerId, focusedTodoId, todos, focusCandidates])

  useEffect(() => {
    if (!focusedTodoId) return
    const exists = todos.some((t) => t.id === focusedTodoId && t.status !== 'done')
    if (!exists) {
      setFocusedTodoId(null)
    }
  }, [focusedTodoId, todos])

  const popupTodos = useMemo(
    () => selectTodos(todos, { filter: activeFilter, selectedDate, activeTag, searchQuery }, sortType),
    [todos, activeFilter, selectedDate, activeTag, searchQuery, sortType]
  )

  useEffect(() => {
    setSelectedTodoIds((current) => current.filter((id) => popupTodos.some((todo) => todo.id === id)))
  }, [popupTodos])

  useEffect(() => {
    setSelectedTodoIds([])
  }, [activeFilter, selectedDate, activeTag, searchQuery])

  const filtersNav = (
    <>
      {FILTERS.map(({ key, label, Icon }) => (
        <button
          key={key}
          onClick={() => setActiveFilter(key)}
          className={cn(
            'flex items-center rounded-xl transition-colors text-left',
            isDesktop ? 'gap-2 px-3 py-2 text-sm' : 'gap-1.5 px-2 py-1.5 text-[12px]',
            activeFilter === key
              ? 'bg-white/[0.07] text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
              : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.03]'
          )}
        >
          <Icon size={isDesktop ? 12 : 11} />
          {label}
        </button>
      ))}
    </>
  )

  const dateNavigator = activeFilter === 'today' && (
    <div className={cn('flex items-center gap-2', isDesktop ? 'rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-3' : 'px-3 py-2 border-b border-white/[0.04] shrink-0')}>
      <button
        onClick={() => setSelectedDate(offsetDate(selectedDate, -1))}
        className="size-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] active:scale-[0.96]"
      >
        <ChevronLeft size={15} />
      </button>

      <div className="flex-1 flex items-center justify-center gap-2">
        <span className={cn('text-sm tabular-nums tracking-wide', isToday ? 'text-zinc-100' : 'text-zinc-400')}>
          {formatDate(selectedDate)}
        </span>
        {isToday && (
          <span className="text-[10px] tracking-widest uppercase text-teal-400 font-semibold px-1.5 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20">
            오늘
          </span>
        )}
      </div>

      <button
        onClick={() => setSelectedDate(offsetDate(selectedDate, 1))}
        className="size-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] active:scale-[0.96]"
      >
        <ChevronRight size={15} />
      </button>
    </div>
  )

  const tagSelector = activeFilter === 'tag' && (
    <div className={cn('flex flex-wrap gap-1.5', isDesktop ? 'rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-3 min-h-[88px] content-start' : 'px-3 py-2 border-b border-white/[0.04] shrink-0 min-h-[40px]')}>
      {allTags.length === 0 ? (
        <span className="text-xs text-zinc-600 self-center">태그가 없습니다</span>
      ) : (
        allTags.map((tag) => (
          <button
            key={tag}
            onClick={() => setActiveTag(activeTag === tag ? null : tag)}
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
  )

  const sharedTodoListProps = {
    activeTimerId,
    getDisplayElapsed,
    onSetStatus: changeStatus,
    onToggleImportant: toggleImportant,
    onDelete: deleteTodo,
    onUpdateDescription: updateDescription,
    onUpdateDueDate: updateDueDate,
    onUpdateTags: updateTags,
    onToggleTimer: toggleTimer,
    onResetTimer: handleResetTimer,
    onUpdatePriority: updatePriority,
    onUpdateLink: updateLink,
    onAddSubtask: addSubtask,
    onToggleSubtask: toggleSubtask,
    onDeleteSubtask: deleteSubtask,
    onReorder: reorderTodos,
  }

  function toggleTodoSelection(id: string) {
    setSelectedTodoIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    )
  }

  function toggleSelectionFor(ids: string[]) {
    setSelectedTodoIds((current) => {
      const allSelected = ids.every((id) => current.includes(id))
      if (allSelected) {
        return current.filter((id) => !ids.includes(id))
      }
      return Array.from(new Set([...current, ...ids]))
    })
  }

  function clearSelection() {
    setSelectedTodoIds([])
  }

  function handleBulkComplete() {
    setStatusForTodos(selectedTodoIds, 'done')
    clearSelection()
  }

  function handleBulkImportant(next: boolean) {
    setImportantForTodos(selectedTodoIds, next)
    clearSelection()
  }

  function handleBulkDelete() {
    deleteTodos(selectedTodoIds)
    clearSelection()
  }

  const todoList = (
    <TodoList
      todos={popupTodos}
      {...sharedTodoListProps}
    />
  )

  const addInput = activeFilter !== 'completed' && (
    <AddTodoInput
      focusSignal={focusAddSignal}
      onAdd={(title, tags) => addTodo(title, activeFilter === 'today' ? selectedDate : undefined, tags)}
    />
  )

  if (isDesktop) {
    return (
      <DesktopView
        todos={popupTodos}
        counts={counts}
        activeFilter={activeFilter}
        onChangeFilter={setActiveFilter}
        selectedDate={selectedDate}
        onPrevDate={() => setSelectedDate(offsetDate(selectedDate, -1))}
        onNextDate={() => setSelectedDate(offsetDate(selectedDate, 1))}
        today={today}
        activeTag={activeTag}
        onChangeTag={(tag) => setActiveTag(tag)}
        allTags={allTags}
        searchQuery={searchQuery}
        onChangeSearch={setSearchQuery}
        sortType={sortType}
        onCycleSort={() => {
          const idx = SORT_CYCLE.indexOf(sortType)
          setSortType(SORT_CYCLE[(idx + 1) % SORT_CYCLE.length])
        }}
        onAdd={(title, tags) => addTodo(title, activeFilter === 'today' ? selectedDate : undefined, tags)}
        focusAddSignal={focusAddSignal}
        selectedIds={selectedTodoIds}
        onToggleSelect={toggleTodoSelection}
        onSelectAll={toggleSelectionFor}
        onClearSelection={clearSelection}
        onBulkComplete={handleBulkComplete}
        onBulkImportant={handleBulkImportant}
        onBulkDelete={handleBulkDelete}
        listProps={sharedTodoListProps}
        focusedTodo={focusedTodo}
        focusCandidates={focusCandidates}
        activeTimerId={activeTimerId}
        onToggleTimer={toggleTimer}
        onSetStatus={changeStatus}
        onSetFocused={setFocusedTodoId}
        getDisplayElapsed={getDisplayElapsed}
        onClose={() => window.api.hideWindow()}
      />
    )
  }

  return (
    <div className="relative grain w-full h-full flex flex-col overflow-hidden app-surface border border-white/[0.06] shadow-[0_8px_48px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.04)] select-none font-sans">
      <div className="h-[1px] shrink-0 bg-gradient-to-r from-transparent via-teal-500/40 to-transparent" />
      <div style={drag} className="flex items-center gap-2 px-4 py-3 bg-white/[0.02] border-b border-white/[0.04] shrink-0">
        <div className="flex-1 min-w-0">
          <span className="text-sm font-semibold text-zinc-200 block leading-none tracking-tight text-balance">Daily Todo</span>
          <span className="text-[11px] text-zinc-500 tabular-nums tracking-wide mt-0.5 block">{formatDate(today)}</span>
        </div>
        <button
          style={noDrag}
          onClick={() => {
            const idx = SORT_CYCLE.indexOf(sortType)
            setSortType(SORT_CYCLE[(idx + 1) % SORT_CYCLE.length])
          }}
          className={cn(
            'relative flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] active:scale-[0.96] after:absolute after:content-[\'\'] after:-inset-1',
            sortType !== 'manual'
              ? 'text-teal-400 bg-teal-500/10'
              : 'text-zinc-600 hover:text-zinc-300 hover:bg-white/[0.04]'
          )}
        >
          <ArrowUpDown size={10} />
          {SORT_LABELS[sortType]}
        </button>
        <button
          style={noDrag}
          onClick={() => {
            setShowSearch((v) => !v)
            if (showSearch) setSearchQuery('')
          }}
          className={cn(
            'relative size-6 flex items-center justify-center rounded-md active:scale-[0.96] after:absolute after:content-[\'\'] after:-inset-2',
            showSearch
              ? 'text-teal-400 bg-teal-500/10'
              : 'text-zinc-600 hover:text-zinc-300 hover:bg-white/[0.04]'
          )}
        >
          <Search size={12} />
        </button>
        <button
          style={noDrag}
          onClick={() => setHelpOpen(true)}
          aria-label="도움말"
          className="relative size-6 flex items-center justify-center rounded-md text-zinc-600 hover:text-zinc-300 hover:bg-white/[0.04] active:scale-[0.96] after:absolute after:content-[''] after:-inset-2"
        >
          <CircleHelp size={12} />
        </button>
        <button
          style={noDrag}
          onClick={() => window.api.hideWindow()}
          aria-label="닫기"
          className="relative size-6 flex items-center justify-center rounded-md text-zinc-600 hover:text-red-400 hover:bg-white/[0.04] active:scale-[0.96] after:absolute after:content-[''] after:-inset-2"
        >
          <X size={12} />
        </button>
      </div>
      {showSearch && (
        <div className="px-3 py-2 border-b border-white/[0.04] shrink-0">
          <div className="relative">
            <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="제목, 메모, 태그 검색..."
              className="w-full bg-white/[0.04] border border-white/[0.06] rounded-lg pl-7 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-teal-500/40"
            />
          </div>
        </div>
      )}
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-white/[0.04] shrink-0">{filtersNav}</div>
      {dateNavigator}
      {tagSelector}
      {todoList}
      {addInput}
      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  )
}
