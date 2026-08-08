import React from 'react'
import { X } from 'lucide-react'
import { TRAY_TIPS } from '../lib/shortcuts'
import { useShortcutEditor } from '../hooks/useShortcutEditor'
import {
  SHORTCUT_LABELS,
  SHORTCUT_UNAVAILABLE_MESSAGE,
  toDisplayAccelerator,
  type ShortcutState
} from '../../../shared/shortcuts'

interface HelpPanelProps {
  open: boolean
  onClose: () => void
}

interface ShortcutRowProps {
  state: ShortcutState
  capturing: boolean
  note: string | null
  onStartCapture: () => void
}

const KBD_BASE =
  'rounded-md border px-2 py-1 text-[11px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400'

const KBD_CAPTURING =
  'animate-pulse motion-reduce:animate-none border-sky-400/55 bg-sky-400/10 text-sky-200'
const KBD_ACTIVE =
  'border-white/[0.14] bg-white/[0.04] text-zinc-200 hover:border-white/[0.26] hover:bg-white/[0.09]'
const KBD_INACTIVE = 'border-amber-400/45 bg-amber-400/10 text-amber-400'

function ShortcutRow({
  state,
  capturing,
  note,
  onStartCapture
}: ShortcutRowProps): React.JSX.Element {
  const label = SHORTCUT_LABELS[state.action]
  const accelerator = toDisplayAccelerator(state.accelerator)
  const message = note ?? (state.active ? null : SHORTCUT_UNAVAILABLE_MESSAGE)

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-zinc-300">{label}</span>
        <button
          onClick={onStartCapture}
          aria-label={
            capturing
              ? `${label} — 새 단축키를 누르세요. Esc로 취소`
              : `${label} 단축키 변경 — 현재 ${accelerator}`
          }
          className={`${KBD_BASE} ${capturing ? KBD_CAPTURING : state.active ? KBD_ACTIVE : KBD_INACTIVE}`}
        >
          {capturing ? '키를 누르세요…' : `${accelerator}${state.active ? '' : ' ⚠'}`}
        </button>
      </div>
      {message && (
        <p role="status" className="text-right text-[11px] leading-4 text-amber-400">
          {message}
        </p>
      )}
    </div>
  )
}

export function HelpPanel({ open, onClose }: HelpPanelProps): React.JSX.Element | null {
  const { shortcuts, capturing, feedback, error, startCapture, resetToDefaults } =
    useShortcutEditor(open)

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
          {(shortcuts ?? []).map((state) => (
            <ShortcutRow
              key={state.action}
              state={state}
              capturing={capturing === state.action}
              note={feedback?.action === state.action ? feedback.text : null}
              onStartCapture={() => startCapture(state.action)}
            />
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-2.5 text-[11px] leading-4 text-amber-400">
            {error}
          </p>
        )}

        {capturing && (
          <p className="mt-2.5 text-[11px] leading-4 text-zinc-500">
            ⚠ 이미 등록된 세 조합은 인식되지 않습니다
          </p>
        )}

        <div className="mt-3 flex justify-end">
          <button
            onClick={resetToDefaults}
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
