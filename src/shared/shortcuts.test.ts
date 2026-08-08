import { describe, it, expect } from 'vitest'
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_LABELS,
  SHORTCUT_ORDER,
  fromKeyboardEvent,
  isShortcutAction,
  normalizeShortcutConfig,
  toDisplayAccelerator,
  validateAccelerator,
  type KeyEventLike
} from './shortcuts'

function key(code: string, mods: Partial<KeyEventLike> = {}): KeyEventLike {
  return { code, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...mods }
}

describe('상수', () => {
  it('표시 순서는 기존 도움말 순서(데스크톱 → 빠른 추가 → 위젯)를 유지한다', () => {
    expect(SHORTCUT_ORDER).toEqual(['openDesktop', 'quickAdd', 'toggleWidget'])
  })

  it('기본값은 기존 하드코딩 조합과 같다', () => {
    expect(DEFAULT_SHORTCUTS).toEqual({
      toggleWidget: 'Control+Shift+D',
      quickAdd: 'Control+Shift+N',
      openDesktop: 'Control+Shift+M'
    })
  })

  it('모든 액션에 라벨이 있다', () => {
    for (const action of SHORTCUT_ORDER) {
      expect(SHORTCUT_LABELS[action]).toBeTruthy()
    }
  })

  it('기본값과 라벨의 키가 SHORTCUT_ORDER와 정확히 일치한다', () => {
    const order = [...SHORTCUT_ORDER].sort()
    expect(Object.keys(DEFAULT_SHORTCUTS).sort()).toEqual(order)
    expect(Object.keys(SHORTCUT_LABELS).sort()).toEqual(order)
  })

  it('기본값끼리는 서로 겹치지 않는다', () => {
    const values = Object.values(DEFAULT_SHORTCUTS)
    expect(new Set(values).size).toBe(values.length)
  })
})

describe('isShortcutAction', () => {
  it('알려진 액션만 통과시킨다', () => {
    for (const action of SHORTCUT_ORDER) {
      expect(isShortcutAction(action)).toBe(true)
    }
  })

  it('IPC로 들어올 수 있는 임의 값은 거부한다', () => {
    for (const value of ['', 'toString', '__proto__', 'openDesktopApp', 42, null, undefined, {}]) {
      expect(isShortcutAction(value)).toBe(false)
    }
  })
})

describe('validateAccelerator', () => {
  it.each([
    'Control+Shift+D',
    'Control+Shift+N',
    'Control+Shift+M',
    'Control+Alt+T',
    'Alt+Space',
    'Super+K',
    'Control+F5',
    'Super+Shift+num5',
    'Control+/',
    'Control+Shift+1'
  ])('허용: %s', (accel) => {
    expect(validateAccelerator(accel)).toEqual({ ok: true })
  })

  it.each(['F1', 'F9', 'F24'])('수정자 없는 F키는 타이핑을 가로채지 않으므로 허용: %s', (accel) => {
    expect(validateAccelerator(accel)).toEqual({ ok: true })
  })

  it('수정자가 전혀 없으면 거부한다', () => {
    const result = validateAccelerator('D')
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.reason).toBe('수정자가 없습니다')
  })

  it('Shift 단독은 거부한다 — 전역에서 대문자 입력을 가로채기 때문', () => {
    const result = validateAccelerator('Shift+D')
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.reason).toBe('Ctrl, Alt, Win 중 하나를 포함하세요')
  })

  it('수정자만 있고 일반 키가 없으면 거부한다', () => {
    for (const accel of ['Control', 'Shift', 'Control+Shift']) {
      const result = validateAccelerator(accel)
      expect(result.ok).toBe(false)
      expect(result.ok === false && result.reason).toBe('일반 키가 없습니다')
    }
  })

  it('Escape는 캡처 취소용이라 거부한다', () => {
    const result = validateAccelerator('Escape')
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.reason).toBe('Escape는 취소용으로 예약되어 있습니다')
  })

  it.each(['Control+Shift+ㅇ', 'Control+Shift+Banana', 'Control+훈민정음'])(
    'Electron이 모르는 키 이름은 거부한다: %s',
    (accel) => {
      const result = validateAccelerator(accel)
      expect(result.ok).toBe(false)
      expect(result.ok === false && result.reason).toBe('지원하지 않는 키입니다')
    }
  )

  it('알 수 없는 수정자는 거부한다', () => {
    const result = validateAccelerator('Hyper+D')
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.reason).toBe('알 수 없는 수정자입니다')
  })

  it.each(['', '   '])('빈 값은 거부한다: %j', (accel) => {
    const result = validateAccelerator(accel)
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.reason).toBe('빈 값입니다')
  })
})

describe('toDisplayAccelerator', () => {
  it('Control을 Ctrl로 바꾼다', () => {
    expect(toDisplayAccelerator('Control+Shift+D')).toBe('Ctrl+Shift+D')
  })

  it('Super를 Win으로 바꾼다', () => {
    expect(toDisplayAccelerator('Super+K')).toBe('Win+K')
  })

  it('바꿀 게 없으면 그대로 둔다', () => {
    expect(toDisplayAccelerator('Alt+Space')).toBe('Alt+Space')
    expect(toDisplayAccelerator('F9')).toBe('F9')
  })
})

describe('fromKeyboardEvent', () => {
  it('code 기반으로 변환한다 — 한글 입력 모드에서도 흔들리지 않는다', () => {
    expect(fromKeyboardEvent(key('KeyD', { ctrlKey: true, shiftKey: true }))).toBe(
      'Control+Shift+D'
    )
  })

  it('수정자만 눌린 상태는 null을 반환해 캡처가 계속 대기하게 한다', () => {
    expect(fromKeyboardEvent(key('ControlLeft', { ctrlKey: true }))).toBeNull()
    expect(fromKeyboardEvent(key('ShiftRight', { shiftKey: true }))).toBeNull()
    expect(fromKeyboardEvent(key('AltLeft', { altKey: true }))).toBeNull()
    expect(fromKeyboardEvent(key('MetaLeft', { metaKey: true }))).toBeNull()
  })

  it('수정자 순서를 Control → Alt → Super → Shift로 정규화한다', () => {
    const accel = fromKeyboardEvent(
      key('KeyT', { shiftKey: true, ctrlKey: true, metaKey: true, altKey: true })
    )
    expect(accel).toBe('Control+Alt+Super+Shift+T')
  })

  it('숫자·기능키·문장부호를 변환한다', () => {
    expect(fromKeyboardEvent(key('Digit1', { ctrlKey: true }))).toBe('Control+1')
    expect(fromKeyboardEvent(key('F9'))).toBe('F9')
    expect(fromKeyboardEvent(key('Slash', { ctrlKey: true }))).toBe('Control+/')
    expect(fromKeyboardEvent(key('Space', { altKey: true }))).toBe('Alt+Space')
    expect(fromKeyboardEvent(key('Numpad5', { ctrlKey: true }))).toBe('Control+num5')
  })

  it('알 수 없는 code는 null을 반환한다', () => {
    expect(fromKeyboardEvent(key('Lang1', { ctrlKey: true }))).toBeNull()
  })
})

describe('normalizeShortcutConfig', () => {
  it('없거나 비어 있으면 기본값을 준다', () => {
    expect(normalizeShortcutConfig(undefined)).toEqual(DEFAULT_SHORTCUTS)
    expect(normalizeShortcutConfig(null)).toEqual(DEFAULT_SHORTCUTS)
    expect(normalizeShortcutConfig({})).toEqual(DEFAULT_SHORTCUTS)
    expect(normalizeShortcutConfig('nonsense')).toEqual(DEFAULT_SHORTCUTS)
  })

  it('일부만 저장돼 있으면 나머지를 기본값으로 채운다', () => {
    expect(normalizeShortcutConfig({ quickAdd: 'Control+Alt+T' })).toEqual({
      ...DEFAULT_SHORTCUTS,
      quickAdd: 'Control+Alt+T'
    })
  })

  it('손으로 편집돼 유효하지 않은 값은 해당 항목만 기본값으로 되돌린다', () => {
    expect(normalizeShortcutConfig({ quickAdd: 'Shift+D', openDesktop: 'F9' })).toEqual({
      ...DEFAULT_SHORTCUTS,
      openDesktop: 'F9'
    })
  })

  it('타입이 어긋난 값도 기본값으로 되돌린다', () => {
    expect(normalizeShortcutConfig({ quickAdd: 42, toggleWidget: null })).toEqual(DEFAULT_SHORTCUTS)
  })

  it('세 액션이 같은 조합으로 저장돼 있으면 뒤쪽 중복을 기본값으로 되돌린다', () => {
    const result = normalizeShortcutConfig({
      openDesktop: 'Control+Alt+T',
      quickAdd: 'Control+Alt+T',
      toggleWidget: 'Control+Shift+D'
    })
    expect(result.openDesktop).toBe('Control+Alt+T')
    expect(result.quickAdd).toBe(DEFAULT_SHORTCUTS.quickAdd)
    expect(result.toggleWidget).toBe('Control+Shift+D')
  })

  // 19-1: 저장값이 다른 액션의 기본값을 선점한 경우, 그 기본값으로 폴백하면 중복이 생겼다.
  it('저장값이 다른 액션의 기본값을 쓰고 있으면 폴백이 그 값을 다시 고르지 않는다', () => {
    const result = normalizeShortcutConfig({ openDesktop: DEFAULT_SHORTCUTS.toggleWidget })

    expect(result.openDesktop).toBe(DEFAULT_SHORTCUTS.toggleWidget)
    expect(new Set(Object.values(result)).size).toBe(SHORTCUT_ORDER.length)
  })

  it.each([
    [{ openDesktop: 'Control+Shift+D' }],
    [{ openDesktop: 'Control+Shift+D', quickAdd: 'Control+Shift+M' }],
    [{ toggleWidget: 'Control+Shift+M', quickAdd: 'Control+Shift+D' }],
    [{ openDesktop: 'Control+Shift+N', quickAdd: 'Control+Shift+N' }],
    [{ quickAdd: 'Shift+D', toggleWidget: 'Control+Shift+M' }]
  ])('어떤 조합이 저장돼 있어도 중복 없는 설정을 반환한다: %j', (stored) => {
    const values = Object.values(normalizeShortcutConfig(stored))

    expect(values).toHaveLength(SHORTCUT_ORDER.length)
    expect(new Set(values).size).toBe(SHORTCUT_ORDER.length)
    for (const accelerator of values) {
      expect(validateAccelerator(accelerator)).toEqual({ ok: true })
    }
  })
})
