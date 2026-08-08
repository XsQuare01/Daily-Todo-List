import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HelpPanel } from './HelpPanel'
import type { ShortcutState } from '../../../shared/shortcuts'

const DEFAULT_STATES: ShortcutState[] = [
  { action: 'openDesktop', accelerator: 'Control+Shift+M', active: true },
  { action: 'quickAdd', accelerator: 'Control+Shift+N', active: true },
  { action: 'toggleWidget', accelerator: 'Control+Shift+D', active: true }
]

const mockGetShortcuts = vi.fn()
const mockSetShortcut = vi.fn()
const mockResetShortcuts = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  mockGetShortcuts.mockResolvedValue(DEFAULT_STATES)
  mockSetShortcut.mockResolvedValue({ ok: true, shortcuts: DEFAULT_STATES })
  mockResetShortcuts.mockResolvedValue({ ok: true, shortcuts: DEFAULT_STATES })

  Object.defineProperty(window, 'api', {
    value: {
      getShortcuts: mockGetShortcuts,
      setShortcut: mockSetShortcut,
      resetShortcuts: mockResetShortcuts
    },
    writable: true
  })
})

/** 뱃지를 눌러 캡처 대기 상태로 만든다. */
async function startCapture(label: string): Promise<void> {
  await userEvent.click(
    await screen.findByRole('button', { name: new RegExp(`${label} 단축키 변경`) })
  )
}

describe('HelpPanel', () => {
  it('open=false면 렌더되지 않는다', () => {
    const { container } = render(<HelpPanel open={false} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('open=true면 설정에서 읽은 단축키를 보여준다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    expect(await screen.findByText('Ctrl+Shift+M')).toBeInTheDocument()
    expect(screen.getByText('데스크톱 화면 열기')).toBeInTheDocument()
  })

  it('저장값은 Control 표기지만 화면에는 Ctrl로 보여준다', async () => {
    mockGetShortcuts.mockResolvedValue([
      { action: 'openDesktop', accelerator: 'Super+K', active: true }
    ])
    render(<HelpPanel open onClose={() => {}} />)
    expect(await screen.findByText('Win+K')).toBeInTheDocument()
  })

  it('닫기 버튼이 onClose를 호출한다', async () => {
    const onClose = vi.fn()
    render(<HelpPanel open onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('HelpPanel 키 캡처', () => {
  it('뱃지를 클릭하면 캡처 대기 상태로 바뀐다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    expect(screen.getByText('키를 누르세요…')).toBeInTheDocument()
    expect(screen.getByText(/이미 등록된 세 조합은 인식되지 않습니다/)).toBeInTheDocument()
  })

  it('Esc를 누르면 캡처를 취소하고 원래 조합으로 돌아온다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByText('키를 누르세요…')).not.toBeInTheDocument()
    expect(screen.getByText('Ctrl+Shift+N')).toBeInTheDocument()
    expect(mockSetShortcut).not.toHaveBeenCalled()
  })

  it('유효한 조합을 누르면 저장 요청을 보낸다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Control>}{Alt>}t{/Alt}{/Control}')

    expect(mockSetShortcut).toHaveBeenCalledWith('quickAdd', 'Control+Alt+T')
  })

  it('수정자만 누르고 있으면 아무것도 확정하지 않는다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Control>}')

    expect(screen.getByText('키를 누르세요…')).toBeInTheDocument()
    expect(mockSetShortcut).not.toHaveBeenCalled()
  })

  it('Shift 단독 조합은 거부하고 캡처를 유지한다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Shift>}d{/Shift}')

    expect(await screen.findByText('Ctrl, Alt, Win 중 하나를 포함하세요')).toBeInTheDocument()
    expect(screen.getByText('키를 누르세요…')).toBeInTheDocument()
    expect(mockSetShortcut).not.toHaveBeenCalled()
  })

  it('등록에 실패하면 사유를 보여주고 이전 조합을 유지한다', async () => {
    mockSetShortcut.mockResolvedValue({
      ok: false,
      reason: '다른 앱이 사용 중입니다',
      shortcuts: DEFAULT_STATES
    })
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Control>}{Alt>}t{/Alt}{/Control}')

    expect(await screen.findByText('다른 앱이 사용 중입니다')).toBeInTheDocument()
    expect(screen.getByText('Ctrl+Shift+N')).toBeInTheDocument()
  })
})

describe('HelpPanel 등록 상태 표시', () => {
  it('시작 시 등록에 실패한 항목은 경고를 단다', async () => {
    mockGetShortcuts.mockResolvedValue([
      { action: 'quickAdd', accelerator: 'Control+Alt+P', active: false }
    ])
    render(<HelpPanel open onClose={() => {}} />)

    expect(await screen.findByText('Ctrl+Alt+P ⚠')).toBeInTheDocument()
    expect(screen.getByText('다른 앱이 사용 중입니다')).toBeInTheDocument()
  })

  it('기본값 복원 버튼이 resetShortcuts를 호출한다', async () => {
    render(<HelpPanel open onClose={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: '기본값 복원' }))

    expect(mockResetShortcuts).toHaveBeenCalledOnce()
  })
})

// 04-3 / EX-3: IPC는 항상 응답하는 함수 호출이 아니다. reject되면 조용히 사라지면 안 된다.
describe('HelpPanel IPC 실패 처리', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('조회가 실패하면 빈 목록 대신 실패를 알린다', async () => {
    mockGetShortcuts.mockRejectedValue(new Error('IPC 연결 종료'))
    render(<HelpPanel open onClose={() => {}} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('단축키를 불러오지 못했습니다')
  })

  it('변경 요청이 거부되면 해당 항목에 실패를 표시한다', async () => {
    mockSetShortcut.mockRejectedValue(new Error('handler throw'))
    render(<HelpPanel open onClose={() => {}} />)
    await startCapture('빠른 추가 \\(팝업\\)')

    await userEvent.keyboard('{Control>}{Alt>}t{/Alt}{/Control}')

    expect(await screen.findByText('단축키를 변경하지 못했습니다')).toBeInTheDocument()
  })

  it('복원 요청이 거부되면 실패를 알린다', async () => {
    mockResetShortcuts.mockRejectedValue(new Error('handler throw'))
    render(<HelpPanel open onClose={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: '기본값 복원' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('기본값으로 되돌리지 못했습니다')
  })

  it('저장에 실패하면 main이 돌려준 사유를 보여준다', async () => {
    mockResetShortcuts.mockResolvedValue({
      ok: false,
      reason: '설정 파일을 읽을 수 없어 저장하지 못했습니다',
      shortcuts: DEFAULT_STATES
    })
    render(<HelpPanel open onClose={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: '기본값 복원' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '설정 파일을 읽을 수 없어 저장하지 못했습니다'
    )
  })
})
