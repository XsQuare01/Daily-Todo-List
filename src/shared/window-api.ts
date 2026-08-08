import type { ShortcutAction, ShortcutState } from './shortcuts'

export interface SetShortcutResult {
  ok: boolean
  /** 실패 사유. 사용자에게 그대로 보여줄 수 있는 문장. */
  reason?: string
  /** 성공이든 롤백이든 갱신된 전체 상태. */
  shortcuts: ShortcutState[]
}

export interface WindowApi {
  getTodos: () => Promise<string>
  saveTodos: (json: string) => Promise<void>
  hideWindow: () => void
  openDesktopApp: () => void
  getNetworkDate: () => Promise<string | null>
  onTodosUpdated: (callback: (json: string) => void) => () => void
  onFocusAdd: (callback: () => void) => () => void
  openExternal: (url: string) => void
  getShortcuts: () => Promise<ShortcutState[]>
  setShortcut: (action: ShortcutAction, accelerator: string) => Promise<SetShortcutResult>
  resetShortcuts: () => Promise<ShortcutState[]>
}
