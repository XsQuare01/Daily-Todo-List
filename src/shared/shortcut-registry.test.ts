import { describe, it, expect, vi, type Mock } from 'vitest'
import { createShortcutRegistry, type GlobalShortcutLike } from './shortcut-registry'
import { DEFAULT_SHORTCUTS, SHORTCUT_ORDER, type ShortcutAction } from './shortcuts'

/** globalShortcut 대역. occupied에 든 조합은 다른 앱이 선점한 것처럼 false를 반환한다. */
function createFakeGlobalShortcut(occupied: string[] = []): GlobalShortcutLike & {
  registered: Map<string, () => void>
  calls: string[]
  occupy: (accelerator: string) => void
} {
  const registered = new Map<string, () => void>()
  const calls: string[] = []
  const taken = new Set(occupied)

  return {
    registered,
    calls,
    occupy: (accelerator) => taken.add(accelerator),
    register(accelerator, callback) {
      calls.push(`register:${accelerator}`)
      if (taken.has(accelerator) || registered.has(accelerator)) return false
      registered.set(accelerator, callback)
      return true
    },
    unregister(accelerator) {
      calls.push(`unregister:${accelerator}`)
      registered.delete(accelerator)
    }
  }
}

function createHandlers(): Record<ShortcutAction, Mock<() => void>> {
  return {
    toggleWidget: vi.fn<() => void>(),
    quickAdd: vi.fn<() => void>(),
    openDesktop: vi.fn<() => void>()
  }
}

describe('apply', () => {
  it('세 개를 모두 등록하고 active로 표시한다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())

    const states = registry.apply(DEFAULT_SHORTCUTS)

    expect(states.every((s) => s.active)).toBe(true)
    expect([...gs.registered.keys()].sort()).toEqual(
      ['Control+Shift+D', 'Control+Shift+M', 'Control+Shift+N'].sort()
    )
  })

  it('도움말 표시 순서대로 상태를 돌려준다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())

    const states = registry.apply(DEFAULT_SHORTCUTS)

    expect(states.map((s) => s.action)).toEqual([...SHORTCUT_ORDER])
  })

  it('등록한 가속기가 해당 액션의 핸들러를 부른다', () => {
    const gs = createFakeGlobalShortcut()
    const handlers = createHandlers()
    createShortcutRegistry(gs, handlers).apply(DEFAULT_SHORTCUTS)

    gs.registered.get('Control+Shift+N')?.()

    expect(handlers.quickAdd).toHaveBeenCalledOnce()
    expect(handlers.toggleWidget).not.toHaveBeenCalled()
  })

  it('다른 앱이 선점한 항목만 active=false로 두고 나머지는 살린다', () => {
    const gs = createFakeGlobalShortcut(['Control+Shift+N'])
    const registry = createShortcutRegistry(gs, createHandlers())

    const states = registry.apply(DEFAULT_SHORTCUTS)
    const byAction = Object.fromEntries(states.map((s) => [s.action, s]))

    expect(byAction.quickAdd.active).toBe(false)
    expect(byAction.quickAdd.accelerator).toBe('Control+Shift+N') // 저장값은 유지
    expect(byAction.toggleWidget.active).toBe(true)
    expect(byAction.openDesktop.active).toBe(true)
  })

  it('다시 apply하면 이전 등록을 먼저 해제한다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)

    gs.calls.length = 0
    registry.apply({ ...DEFAULT_SHORTCUTS, quickAdd: 'Control+Alt+T' })

    expect(gs.calls).toContain('unregister:Control+Shift+N')
    expect(gs.registered.has('Control+Alt+T')).toBe(true)
    expect(gs.registered.has('Control+Shift+N')).toBe(false)
  })
})

describe('set — 성공', () => {
  it('이전 가속기만 해제하고 새 가속기를 등록한다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    const result = registry.set('quickAdd', 'Control+Alt+T')

    expect(result.ok).toBe(true)
    expect(gs.calls).toEqual(['unregister:Control+Shift+N', 'register:Control+Alt+T'])
    expect(registry.getConfig().quickAdd).toBe('Control+Alt+T')
  })

  it('나머지 두 단축키는 건드리지 않는다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)

    registry.set('quickAdd', 'Control+Alt+T')

    expect(gs.registered.has('Control+Shift+D')).toBe(true)
    expect(gs.registered.has('Control+Shift+M')).toBe(true)
  })

  it('새 가속기가 해당 액션의 핸들러에 연결된다', () => {
    const gs = createFakeGlobalShortcut()
    const handlers = createHandlers()
    const registry = createShortcutRegistry(gs, handlers)
    registry.apply(DEFAULT_SHORTCUTS)

    registry.set('quickAdd', 'Control+Alt+T')
    gs.registered.get('Control+Alt+T')?.()

    expect(handlers.quickAdd).toHaveBeenCalledOnce()
  })

  it('시작 시 등록에 실패했던 항목은 해제를 시도하지 않는다', () => {
    const gs = createFakeGlobalShortcut(['Control+Shift+N'])
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    const result = registry.set('quickAdd', 'Control+Alt+T')

    expect(result.ok).toBe(true)
    expect(gs.calls).toEqual(['register:Control+Alt+T'])
  })
})

describe('set — 거부와 롤백', () => {
  it('검증에 실패하면 등록을 건드리지 않는다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    const result = registry.set('quickAdd', 'Shift+D')

    expect(result.ok).toBe(false)
    expect(result.reason).toBe('Ctrl, Alt, Win 중 하나를 포함하세요')
    expect(gs.calls).toEqual([])
    expect(registry.getConfig().quickAdd).toBe('Control+Shift+N')
  })

  it('다른 액션이 이미 쓰는 조합이면 등록을 시도조차 하지 않는다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    const result = registry.set('quickAdd', 'Control+Shift+M')

    expect(result.ok).toBe(false)
    expect(result.reason).toBe('이미 다른 기능에 지정된 조합입니다')
    expect(gs.calls).toEqual([])
    expect(registry.getConfig().quickAdd).toBe('Control+Shift+N')
  })

  it('같은 액션에 같은 값을 다시 넣는 건 중복이 아니다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)

    expect(registry.set('quickAdd', 'Control+Shift+N').ok).toBe(true)
  })

  it('다른 앱이 선점했으면 이전 조합을 되살리고 설정을 바꾸지 않는다', () => {
    const gs = createFakeGlobalShortcut(['Control+Alt+P'])
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    const result = registry.set('quickAdd', 'Control+Alt+P')

    expect(result).toMatchObject({ ok: false, reason: '다른 앱이 사용 중입니다' })
    expect(gs.calls).toEqual([
      'unregister:Control+Shift+N',
      'register:Control+Alt+P',
      'register:Control+Shift+N'
    ])
    expect(registry.getConfig().quickAdd).toBe('Control+Shift+N')
    expect(gs.registered.has('Control+Shift+N')).toBe(true)
  })

  it('롤백 재등록마저 실패하면 그 항목을 active=false로 남긴다', () => {
    const gs = createFakeGlobalShortcut(['Control+Alt+P'])
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.occupy('Control+Shift+N') // 되돌리려는 사이 다른 앱이 채감

    const result = registry.set('quickAdd', 'Control+Alt+P')
    const quickAdd = result.shortcuts.find((s) => s.action === 'quickAdd')

    expect(result.ok).toBe(false)
    expect(quickAdd).toMatchObject({ accelerator: 'Control+Shift+N', active: false })
  })

  it('실패해도 갱신된 전체 상태를 함께 돌려준다', () => {
    const gs = createFakeGlobalShortcut(['Control+Alt+P'])
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)

    const result = registry.set('quickAdd', 'Control+Alt+P')

    expect(result.shortcuts.map((s) => s.action)).toEqual([...SHORTCUT_ORDER])
  })
})

describe('reset', () => {
  it('세 개를 모두 기본값으로 되돌린다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    registry.set('quickAdd', 'Control+Alt+T')

    const states = registry.reset()

    expect(registry.getConfig()).toEqual(DEFAULT_SHORTCUTS)
    expect(states.every((s) => s.active)).toBe(true)
    expect(gs.registered.has('Control+Alt+T')).toBe(false)
    expect(gs.registered.has('Control+Shift+N')).toBe(true)
  })

  // 17-8: 전체 해제 후 재등록은 그 사이 다른 앱이 조합을 선점할 창을 만든다.
  it('이미 기본값이고 살아 있으면 해제도 재등록도 하지 않는다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    gs.calls.length = 0

    registry.reset()

    expect(gs.calls).toEqual([])
  })

  it('바뀐 항목만 건드리고 나머지는 등록된 채로 둔다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    registry.set('quickAdd', 'Control+Alt+T')
    gs.calls.length = 0

    registry.reset()

    expect(gs.calls).toEqual(['unregister:Control+Alt+T', 'register:Control+Shift+N'])
  })

  it('두 액션이 서로의 기본값을 들고 있어도 되돌릴 수 있다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply({
      openDesktop: DEFAULT_SHORTCUTS.toggleWidget,
      toggleWidget: DEFAULT_SHORTCUTS.openDesktop,
      quickAdd: DEFAULT_SHORTCUTS.quickAdd
    })

    const states = registry.reset()

    expect(registry.getConfig()).toEqual(DEFAULT_SHORTCUTS)
    expect(states.every((s) => s.active)).toBe(true)
  })

  it('기본값을 다른 앱이 선점했으면 기본값을 유지한 채 active=false로 남긴다', () => {
    const gs = createFakeGlobalShortcut()
    const registry = createShortcutRegistry(gs, createHandlers())
    registry.apply(DEFAULT_SHORTCUTS)
    registry.set('quickAdd', 'Control+Alt+T')
    gs.occupy(DEFAULT_SHORTCUTS.quickAdd)

    const states = registry.reset()
    const quickAdd = states.find((s) => s.action === 'quickAdd')

    // "기본값 복원"을 눌렀으므로 이전 사용자 값으로 되돌리지 않는다.
    expect(quickAdd).toMatchObject({ accelerator: DEFAULT_SHORTCUTS.quickAdd, active: false })
    expect(registry.getConfig().quickAdd).toBe(DEFAULT_SHORTCUTS.quickAdd)
  })
})
