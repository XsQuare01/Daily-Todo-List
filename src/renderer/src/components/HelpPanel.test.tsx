import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HelpPanel } from './HelpPanel'

describe('HelpPanel', () => {
  it('open=false면 렌더되지 않는다', () => {
    const { container } = render(<HelpPanel open={false} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })
  it('open=true면 단축키를 보여준다', () => {
    render(<HelpPanel open onClose={() => {}} />)
    expect(screen.getByText('Ctrl+Shift+M')).toBeInTheDocument()
    expect(screen.getByText('데스크톱 화면 열기')).toBeInTheDocument()
  })
  it('닫기 버튼이 onClose를 호출한다', async () => {
    const onClose = vi.fn()
    render(<HelpPanel open onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
