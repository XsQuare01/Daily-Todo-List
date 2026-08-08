import React, { useCallback, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { TRAY_TIPS } from '../lib/shortcuts'
import {
  SHORTCUT_LABELS,
  fromKeyboardEvent,
  toDisplay,
  validateAccelerator,
  type ShortcutAction,
  type ShortcutState,
} from '../../../shared/shortcuts'

interface HelpPanelProps {
  open: boolean
  onClose: () => void
}

interface Feedback {
  action: ShortcutAction
  text: string
}

const KBD_BASE =
  'rounded-md border px-2 py-1 text-[11px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400'

export function HelpPanel({ open, onClose }: HelpPanelProps): React.JSX.Element | null {
  const [shortcuts, setShortcuts] = useState<ShortcutState[] | null>(null)
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  // 패널이 닫히면 캡처 상태를 버린다 — 다음에 열었을 때 "키를 누르세요…"가 남아 있으면 안 된다.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    setCapturing(null)
    setFeedback(null)
  }

  // 패널을 열 때마다 조회한다 — 다른 창에서 바꾼 값이 있어도 이때 맞춰진다.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    void window.api.getShortcuts().then((states) => {
      if (!cancelled) setShortcuts(states)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const capture = useCallback(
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
      setCapturing(null)
      const result = await window.api.setShortcut(action, accelerator)
      setShortcuts(result.shortcuts)
      setFeedback(result.ok ? null : { action, text: result.reason ?? '변경하지 못했습니다' })
    },
    [capturing],
  )

  useEffect(() => {
    if (!capturing) return
    const listener = (event: KeyboardEvent): void => {
      void capture(event)
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [capturing, capture])

  const handleReset = useCallback(async (): Promise<void> => {
    setCapturing(null)
    setFeedback(null)
    setShortcuts(await window.api.resetShortcuts())
  }, [])

  if (!open) return null

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="w-[360px] rounded-2xl border border-white/[0.14] bg-[#0c0f14] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">단축키 &amp; 사용법</h2>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="size-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05]"
          >
            <X size={14} />
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {(shortcuts ?? []).map((s) => {
            const isCapturing = capturing === s.action
            const note = feedback?.action === s.action ? feedback.text : null
            return (
              <div key={s.action} className="space-y-0.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-zinc-300">{SHORTCUT_LABELS[s.action]}</span>
                  <button
                    onClick={() => {
                      setFeedback(null)
                      setCapturing(s.action)
                    }}
                    aria-label={
                      isCapturing
                        ? `${SHORTCUT_LABELS[s.action]} — 새 단축키를 누르세요. Esc로 취소`
                        : `${SHORTCUT_LABELS[s.action]} 단축키 변경 — 현재 ${toDisplay(s.accelerator)}`
                    }
                    className={
                      isCapturing
                        ? `${KBD_BASE} animate-pulse border-sky-400/55 bg-sky-400/10 text-sky-200`
                        : s.active
                          ? `${KBD_BASE} border-white/[0.14] bg-white/[0.04] text-zinc-200 hover:border-white/[0.26] hover:bg-white/[0.09]`
                          : `${KBD_BASE} border-amber-400/45 bg-amber-400/10 text-amber-400`
                    }
                  >
                    {isCapturing
                      ? '키를 누르세요…'
                      : `${toDisplay(s.accelerator)}${s.active ? '' : ' ⚠'}`}
                  </button>
                </div>
                {(note || !s.active) && (
                  <p role="status" className="text-right text-[11px] leading-4 text-amber-400">
                    {note ?? '다른 앱이 사용 중입니다'}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {capturing && (
          <p className="mt-2.5 text-[11px] leading-4 text-zinc-500">
            ⚠ 이미 등록된 세 조합은 인식되지 않습니다
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <button
            onClick={() => void handleReset()}
            className="rounded-md px-2 py-1 text-[12px] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
          >
            기본값 복원
          </button>
        </div>

        <ul className="mt-4 space-y-1.5 border-t border-white/[0.08] pt-4 text-[12px] leading-5 text-zinc-500">
          {TRAY_TIPS.map((tip) => (
            <li key={tip}>· {tip}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
