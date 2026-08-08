// 전역 단축키 등록/해제/롤백. electron의 globalShortcut을 주입받으므로 테스트가 그대로 돈다.
//
// 항목 하나를 바꿀 때 unregisterAll()로 셋 다 내리지 않는다. 전체 해제는 재등록 중
// 일부가 실패하면 어떤 키는 살고 어떤 키는 죽는 부수 상태를 만들고, 해제된 동안
// 다른 앱이 그 조합을 선점할 창을 연다. 바뀌는 항목만 해제·등록한다.

import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_ORDER,
  SHORTCUT_UNAVAILABLE_MESSAGE,
  validateAccelerator,
  type SetShortcutResult,
  type ShortcutAction,
  type ShortcutConfig,
  type ShortcutState
} from './shortcuts'

export interface GlobalShortcutLike {
  register(accelerator: string, callback: () => void): boolean
  unregister(accelerator: string): void
}

export type ShortcutHandlers = Record<ShortcutAction, () => void>

export interface ShortcutRegistry {
  apply(config: ShortcutConfig): ShortcutState[]
  set(action: ShortcutAction, accelerator: string): SetShortcutResult
  reset(): ShortcutState[]
  getStates(): ShortcutState[]
  getConfig(): ShortcutConfig
}

export function createShortcutRegistry(
  globalShortcut: GlobalShortcutLike,
  handlers: ShortcutHandlers
): ShortcutRegistry {
  const config: ShortcutConfig = { ...DEFAULT_SHORTCUTS }
  const active: Record<ShortcutAction, boolean> = {
    toggleWidget: false,
    quickAdd: false,
    openDesktop: false
  }

  function getStates(): ShortcutState[] {
    return SHORTCUT_ORDER.map((action) => ({
      action,
      accelerator: config[action],
      active: active[action]
    }))
  }

  function release(action: ShortcutAction): void {
    if (active[action]) globalShortcut.unregister(config[action])
    active[action] = false
  }

  /** 등록에 실패해도 저장값은 그대로 둔다 — 상대 앱을 닫으면 다음 시도에 살아난다. */
  function acquire(action: ShortcutAction, accelerator: string): boolean {
    config[action] = accelerator
    active[action] = globalShortcut.register(accelerator, handlers[action])
    return active[action]
  }

  function apply(next: ShortcutConfig): ShortcutState[] {
    for (const action of SHORTCUT_ORDER) release(action)
    for (const action of SHORTCUT_ORDER) acquire(action, next[action])
    return getStates()
  }

  function set(action: ShortcutAction, accelerator: string): SetShortcutResult {
    const validation = validateAccelerator(accelerator)
    if (!validation.ok) {
      return { ok: false, reason: validation.reason, shortcuts: getStates() }
    }

    // isRegistered()는 자기 앱이 등록한 것만 보고하므로 외부 충돌 검사에는 쓸 수 없다.
    // 우리 세 액션끼리의 중복만 여기서 잡고, 외부 충돌은 register()의 반환값으로 안다.
    const clashes = SHORTCUT_ORDER.some(
      (other) => other !== action && config[other] === accelerator
    )
    if (clashes) {
      return { ok: false, reason: '이미 다른 기능에 지정된 조합입니다', shortcuts: getStates() }
    }

    if (config[action] === accelerator && active[action]) {
      return { ok: true, shortcuts: getStates() }
    }

    const previous = config[action]
    release(action)

    if (acquire(action, accelerator)) {
      return { ok: true, shortcuts: getStates() }
    }

    // 새 조합을 다른 앱이 선점했다 — 이전 조합을 되살리고 저장하지 않는다.
    acquire(action, previous)
    return { ok: false, reason: SHORTCUT_UNAVAILABLE_MESSAGE, shortcuts: getStates() }
  }

  /**
   * 기본값으로 되돌린다. 이미 기본값이고 살아 있는 항목은 건드리지 않아,
   * 해제와 재등록 사이에 다른 앱이 끼어들 창을 만들지 않는다.
   *
   * 기본값 등록이 실패하면 이전 사용자 값으로 되돌리지 않는다. "기본값 복원"의
   * 의미가 그것이고, 시작 시 등록 실패와 같은 상태(active=false + UI 경고)로 수렴시킨다.
   */
  function reset(): ShortcutState[] {
    const stale = SHORTCUT_ORDER.filter(
      (action) => config[action] !== DEFAULT_SHORTCUTS[action] || !active[action]
    )

    // 바꿀 항목을 먼저 모두 비운다. 어떤 액션의 기본값을 다른 액션이 들고 있을 수 있어
    // 해제보다 등록을 먼저 하면 자기 자신과 충돌한다.
    for (const action of stale) release(action)
    for (const action of stale) acquire(action, DEFAULT_SHORTCUTS[action])

    return getStates()
  }

  return { apply, set, reset, getStates, getConfig: () => ({ ...config }) }
}
