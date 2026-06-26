import React from 'react'
import { X } from 'lucide-react'
import { SHORTCUTS, TRAY_TIPS } from '../lib/shortcuts'

interface HelpPanelProps {
  open: boolean
  onClose: () => void
}

export function HelpPanel({ open, onClose }: HelpPanelProps): React.JSX.Element | null {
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
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between">
              <span className="text-sm text-zinc-300">{s.label}</span>
              <kbd className="rounded-md border border-white/[0.14] bg-white/[0.04] px-2 py-1 text-[11px] tabular-nums text-zinc-200">
                {s.keys}
              </kbd>
            </div>
          ))}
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
