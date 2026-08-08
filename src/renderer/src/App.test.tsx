import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

const mockGetTodos = vi.fn()
const mockSaveTodos = vi.fn()
const mockGetNetworkDate = vi.fn()
const mockOnTodosUpdated = vi.fn()
const mockOnFocusAdd = vi.fn()
const mockGetShortcuts = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()

  mockGetTodos.mockResolvedValue('[]')
  mockSaveTodos.mockResolvedValue(undefined)
  mockGetNetworkDate.mockResolvedValue('2026-04-18')
  mockOnTodosUpdated.mockImplementation(() => () => {})
  mockOnFocusAdd.mockImplementation(() => () => {})
  mockGetShortcuts.mockResolvedValue([
    { action: 'openDesktop', accelerator: 'Control+Shift+M', active: true },
    { action: 'quickAdd', accelerator: 'Control+Shift+N', active: true },
    { action: 'toggleWidget', accelerator: 'Control+Shift+D', active: true },
  ])

  Object.defineProperty(window, 'api', {
    value: {
      getTodos: mockGetTodos,
      saveTodos: mockSaveTodos,
      hideWindow: vi.fn(),
      openDesktopApp: vi.fn(),
      getNetworkDate: mockGetNetworkDate,
      onTodosUpdated: mockOnTodosUpdated,
      onFocusAdd: mockOnFocusAdd,
      getShortcuts: mockGetShortcuts,
      setShortcut: vi.fn(),
      resetShortcuts: vi.fn(),
    },
    writable: true,
  })
})

describe('App popup mode', () => {
  it('팝업 도움말 버튼이 단축키를 보여준다', async () => {
    render(<App mode="popup" />)
    await userEvent.click(screen.getByRole('button', { name: '도움말' }))
    expect(await screen.findByText('Ctrl+Shift+N')).toBeInTheDocument()
  })
})

describe('App desktop mode', () => {
  it('renders the desktop management workspace shell', async () => {
    render(<App mode="desktop" />)

    expect(screen.getByText('Daily Todo 관리 화면')).toBeInTheDocument()
    expect(screen.getByText('Desktop Workspace')).toBeInTheDocument()
    expect(screen.getByText('Overview')).toBeInTheDocument()
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Important').length).toBeGreaterThan(0)
    expect(screen.queryByText('Pending Lane')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /완료/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /태그/ })).toBeInTheDocument()

    await waitFor(() => {
      expect(mockGetTodos).toHaveBeenCalled()
    })
  })
})
