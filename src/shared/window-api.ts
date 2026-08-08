import type { SetShortcutResult, ShortcutAction, ShortcutState } from './shortcuts'

/**
 * 단축키 IPC 채널의 단일 출처. main의 등록부와 preload의 호출부가 같은 값을 참조한다.
 * 문자열을 양쪽에 따로 적으면 한쪽만 바꿔도 typecheck는 통과하고 호출 시점에 끊긴다.
 */
export const SHORTCUT_CHANNELS = {
  get: 'shortcuts:get',
  set: 'shortcuts:set',
  reset: 'shortcuts:reset'
} as const

export type { SetShortcutResult }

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
  resetShortcuts: () => Promise<SetShortcutResult>
}
