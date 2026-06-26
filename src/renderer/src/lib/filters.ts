import { Archive, Calendar, CircleDot, List, Star, Tag as TagIcon } from 'lucide-react'
import type { FilterType, SortType, Todo } from '../types/todo'
import { sortTodos } from './sort'

export interface ViewParams {
  filter: FilterType
  selectedDate: string
  activeTag: string | null
  searchQuery: string
}

export interface TodoGroups {
  important: Todo[]
  general: Todo[]
}

export function selectTodos(todos: Todo[], params: ViewParams, sort: SortType): Todo[] {
  const { filter, selectedDate, activeTag, searchQuery } = params
  let filtered: Todo[]
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase()
    filtered = todos.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(q))
    )
  } else {
    switch (filter) {
      case 'today':
        filtered = todos.filter((t) => t.createdAt === selectedDate)
        break
      case 'all':
        filtered = todos.filter((t) => t.status !== 'done')
        break
      case 'doing':
        filtered = todos.filter((t) => t.status === 'doing')
        break
      case 'important':
        filtered = todos.filter((t) => t.important && t.status !== 'done')
        break
      case 'completed':
        filtered = todos.filter((t) => t.status === 'done')
        break
      case 'tag':
        filtered = activeTag
          ? todos.filter((t) => t.status !== 'done' && t.tags?.includes(activeTag))
          : todos.filter((t) => t.status !== 'done')
        break
      default:
        filtered = todos
    }
  }
  return sortTodos(filtered, sort)
}

export function groupImportant(todos: Todo[]): TodoGroups {
  const important: Todo[] = []
  const general: Todo[] = []
  for (const t of todos) {
    if (t.important && t.status !== 'done') important.push(t)
    else general.push(t)
  }
  return { important, general }
}

export const FILTERS: {
  key: FilterType
  label: string
  Icon: React.ComponentType<{ size?: number; className?: string }>
}[] = [
  { key: 'today', label: '날짜', Icon: Calendar },
  { key: 'all', label: '전체', Icon: List },
  { key: 'doing', label: '진행중', Icon: CircleDot },
  { key: 'important', label: '중요', Icon: Star },
  { key: 'completed', label: '완료', Icon: Archive },
  { key: 'tag', label: '태그', Icon: TagIcon },
]
