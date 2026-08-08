import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fromKeyboardEvent,
  validateAccelerator,
  type ShortcutAction,
  type ShortcutState
} from '../../../shared/shortcuts'

export interface ShortcutFeedback {
  action: ShortcutAction
  text: string
}

export interface ShortcutEditor {
  shortcuts: ShortcutState[] | null
  capturing: ShortcutAction | null
  /** 특정 항목에 붙는 메시지. 검증 거부나 등록 실패 사유. */
  feedback: ShortcutFeedback | null
  /** 항목에 매이지 않는 오류. 조회 실패처럼 목록 전체가 신뢰할 수 없을 때. */
  error: string | null
  startCapture: (action: ShortcutAction) => void
  resetToDefaults: () => void
}

const LOAD_FAILED = '단축키를 불러오지 못했습니다'
const CHANGE_FAILED = '단축키를 변경하지 못했습니다'
const RESET_FAILED = '기본값으로 되돌리지 못했습니다'

/**
 * 도움말 패널의 단축키 편집 생명주기 — 조회, 키 캡처, 검증, 저장, 복원.
 * 패널은 이 훅이 돌려준 상태를 그리는 일만 한다.
 *
 * IPC는 항상 성공하는 함수 호출이 아니다. main 핸들러가 throw하거나 연결이 끊기면
 * invoke가 reject하므로 세 경로 모두에서 rejection을 UI 상태로 흡수한다.
 */
export function useShortcutEditor(open: boolean): ShortcutEditor {
  const [shortcuts, setShortcuts] = useState<ShortcutState[] | null>(null)
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null)
  const [feedback, setFeedback] = useState<ShortcutFeedback | null>(null)
  const [error, setError] = useState<string | null>(null)

  // 패널이 닫히면 편집 상태를 버린다 — 다음에 열었을 때 "키를 누르세요…"가 남아 있으면 안 된다.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    setCapturing(null)
    setFeedback(null)
    setError(null)
  }

  /**
   * 열림 세대. 닫았다 다시 연 뒤에 이전 세대에서 시작한 요청이 완료되면,
   * 그 결과가 새 패널의 상태를 덮지 않도록 버린다.
   */
  const generation = useRef(0)
  useEffect(() => {
    generation.current += 1
  }, [open])

  // 열 때마다 조회한다 — 다른 창에서 바꾼 값이 있어도 이때 맞춰진다.
  useEffect(() => {
    if (!open) return

    const generationAtStart = generation.current
    let cancelled = false

    window.api
      .getShortcuts()
      .then((states) => {
        if (cancelled || generation.current !== generationAtStart) return
        setShortcuts(states)
        setError(null)
      })
      .catch((cause: unknown) => {
        if (cancelled || generation.current !== generationAtStart) return
        console.error('[shortcuts] 조회 실패', cause)
        setError(LOAD_FAILED)
      })

    return () => {
      cancelled = true
    }
  }, [open])

  const handleCaptureKeyDown = useCallback(
    async (event: KeyboardEvent): Promise<void> => {
      if (!capturing) return
      event.preventDefault()
      event.stopPropagation()

      if (event.code === 'Escape') {
        setCapturing(null)
        setFeedback(null)
        return
      }

      // 수정자만 눌린 상태 — 조합이 완성될 때까지 계속 기다린다.
      const accelerator = fromKeyboardEvent(event)
      if (!accelerator) return

      const validation = validateAccelerator(accelerator)
      if (!validation.ok) {
        // 캡처를 유지해 곧바로 다시 누를 수 있게 한다.
        setFeedback({ action: capturing, text: validation.reason })
        return
      }

      const action = capturing
      const generationAtStart = generation.current
      setCapturing(null)

      try {
        const result = await window.api.setShortcut(action, accelerator)
        if (generation.current !== generationAtStart) return
        setShortcuts(result.shortcuts)
        setFeedback(result.ok ? null : { action, text: result.reason ?? CHANGE_FAILED })
        setError(null)
      } catch (cause) {
        if (generation.current !== generationAtStart) return
        console.error('[shortcuts] 변경 실패', cause)
        setFeedback({ action, text: CHANGE_FAILED })
      }
    },
    [capturing]
  )

  useEffect(() => {
    if (!capturing) return
    const listener = (event: KeyboardEvent): void => {
      void handleCaptureKeyDown(event)
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [capturing, handleCaptureKeyDown])

  const startCapture = useCallback((action: ShortcutAction): void => {
    setFeedback(null)
    setCapturing(action)
  }, [])

  const resetToDefaults = useCallback((): void => {
    const generationAtStart = generation.current
    setCapturing(null)
    setFeedback(null)

    void (async (): Promise<void> => {
      try {
        const result = await window.api.resetShortcuts()
        if (generation.current !== generationAtStart) return
        setShortcuts(result.shortcuts)
        setError(result.ok ? null : (result.reason ?? RESET_FAILED))
      } catch (cause) {
        if (generation.current !== generationAtStart) return
        console.error('[shortcuts] 복원 실패', cause)
        setError(RESET_FAILED)
      }
    })()
  }, [])

  return { shortcuts, capturing, feedback, error, startCapture, resetToDefaults }
}
