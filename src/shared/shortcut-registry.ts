// 전역 단축키 등록/해제/롤백. electron의 globalShortcut을 주입받으므로 테스트가 그대로 돈다.
//
// 항목 하나를 바꿀 때 unregisterAll()로 셋 다 내리지 않는다. 전체 해제는 재등록 중
// 일부가 실패하면 어떤 키는 살고 어떤 키는 죽는 부수 상태를 만든다. 바꾸는 항목만
// 해제·등록하고, 실패하면 이전 조합을 되살린다.

import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_ORDER,
  validateAccelerator,
  type ShortcutAction,
  type ShortcutConfig,
  type ShortcutState,
} from './shortcuts'

export interface GlobalShortcutLike {
  register(accelerator: string, callback: () => void): boolean
  unregister(accelerator: string): void
}

export type ShortcutHandlers = Record<ShortcutAction, () => void>

export interface SetResult {
  ok: boolean
  reason?: string
  /** 성공이든 롤백이든 갱신된 전체 상태. 렌더러가 왕복 한 번으로 UI를 맞춘다. */
  states: ShortcutState[]
}

export interface ShortcutRegistry {
  apply(config: ShortcutConfig): ShortcutState[]
  set(action: ShortcutAction, accelerator: string): SetResult
  reset(): ShortcutState[]
  getStates(): ShortcutState[]
  getConfig(): ShortcutConfig
}

export function createShortcutRegistry(
  globalShortcut: GlobalShortcutLike,
  handlers: ShortcutHandlers,
): ShortcutRegistry {
  const config: ShortcutConfig = { ...DEFAULT_SHORTCUTS }
  const active: Record<ShortcutAction, boolean> = {
    toggleWidget: false,
    quickAdd: false,
    openDesktop: false,
  }

  function getStates(): ShortcutState[] {
    return SHORTCUT_ORDER.map((action) => ({
      action,
      accelerator: config[action],
      active: active[action],
    }))
  }

  function releaseAll(): void {
    for (const action of SHORTCUT_ORDER) {
      if (active[action]) globalShortcut.unregister(config[action])
      active[action] = false
    }
  }

  function apply(next: ShortcutConfig): ShortcutState[] {
    releaseAll()
    for (const action of SHORTCUT_ORDER) {
      config[action] = next[action]
      // 실패해도 저장값은 그대로 둔다 — 상대 앱을 닫으면 다음 실행에 저절로 살아난다.
      active[action] = globalShortcut.register(config[action], handlers[action])
    }
    return getStates()
  }

  function set(action: ShortcutAction, accelerator: string): SetResult {
    const validation = validateAccelerator(accelerator)
    if (!validation.ok) {
      return { ok: false, reason: validation.reason, states: getStates() }
    }

    // isRegistered()는 자기 앱이 등록한 것만 보고하므로 외부 충돌 검사에는 쓸 수 없다.
    // 우리 세 액션끼리의 중복만 여기서 잡고, 외부 충돌은 register()의 반환값으로 안다.
    const clashes = SHORTCUT_ORDER.some((other) => other !== action && config[other] === accelerator)
    if (clashes) {
      return { ok: false, reason: '이미 다른 기능에 지정된 조합입니다', states: getStates() }
    }

    const previous = config[action]
    if (active[action]) globalShortcut.unregister(previous)

    if (globalShortcut.register(accelerator, handlers[action])) {
      config[action] = accelerator
      active[action] = true
      return { ok: true, states: getStates() }
    }

    // 새 조합을 다른 앱이 선점했다 — 이전 조합을 되살리고 저장하지 않는다.
    active[action] = globalShortcut.register(previous, handlers[action])
    return { ok: false, reason: '다른 앱이 사용 중입니다', states: getStates() }
  }

  function reset(): ShortcutState[] {
    return apply({ ...DEFAULT_SHORTCUTS })
  }

  return { apply, set, reset, getStates, getConfig: () => ({ ...config }) }
}
