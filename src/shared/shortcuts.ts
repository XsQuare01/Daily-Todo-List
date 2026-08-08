// 전역 단축키의 단일 출처. 메인(등록)·프리로드(브리지)·렌더러(표시) 모두 여기를 본다.
// electron에 의존하지 않으므로 세 프로세스 어디서든 import할 수 있고 테스트도 그대로 돈다.

/**
 * 액션 목록이자 도움말 표시 순서. 액션 정의의 단일 출처다.
 * ShortcutAction을 여기서 파생시켜, 액션을 추가하고 이 배열에 넣지 않으면
 * 각 Record가 타입 오류를 낸다 — 등록·표시에서 조용히 빠지는 일이 없다.
 */
export const SHORTCUT_ORDER = ['openDesktop', 'quickAdd', 'toggleWidget'] as const

export type ShortcutAction = (typeof SHORTCUT_ORDER)[number]

export type ShortcutConfig = Record<ShortcutAction, string>

/** 등록 실패를 사용자에게 알리는 문구. 레지스트리 응답과 UI 폴백이 같은 값을 쓴다. */
export const SHORTCUT_UNAVAILABLE_MESSAGE = '다른 앱이 사용 중입니다'

export const DEFAULT_SHORTCUTS: ShortcutConfig = {
  toggleWidget: 'Control+Shift+D',
  quickAdd: 'Control+Shift+N',
  openDesktop: 'Control+Shift+M'
}

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  openDesktop: '데스크톱 화면 열기',
  quickAdd: '빠른 추가 (팝업)',
  toggleWidget: '위젯 표시 / 숨김'
}

export type Validation = { ok: true } | { ok: false; reason: string }

export interface KeyEventLike {
  code: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
}

/** 등록 상태까지 실어 렌더러로 넘기는 형태. active=false면 다른 앱이 선점한 것. */
export interface ShortcutState {
  action: ShortcutAction
  accelerator: string
  active: boolean
}

/**
 * 단축키 변경 결과. 레지스트리·IPC·렌더러가 모두 이 한 가지 모양을 쓴다.
 * 성공이든 롤백이든 갱신된 전체 상태를 함께 실어 왕복 한 번으로 UI를 맞춘다.
 */
export interface SetShortcutResult {
  ok: boolean
  /** 실패 사유. 사용자에게 그대로 보여줄 수 있는 문장. */
  reason?: string
  shortcuts: ShortcutState[]
}

const MODIFIERS = ['Control', 'Alt', 'Super', 'Shift'] as const
type Modifier = (typeof MODIFIERS)[number]

/** Shift는 문자 변형자라 단독으로는 수정자로 치지 않는다 — Shift+D는 대문자 D를 가로챈다. */
const STRONG_MODIFIERS: readonly Modifier[] = ['Control', 'Alt', 'Super']

const F_KEY = /^F([1-9]|1[0-9]|2[0-4])$/

const MODIFIER_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight'
])

const CODE_TO_KEY: Record<string, string> = {
  Space: 'Space',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Enter: 'Return',
  NumpadEnter: 'Return',
  Escape: 'Escape',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  PrintScreen: 'PrintScreen',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
  NumpadDecimal: 'numdec',
  NumpadAdd: 'numadd',
  NumpadSubtract: 'numsub',
  NumpadDivide: 'numdiv',
  NumpadMultiply: 'nummult'
}

/** Electron 가속기가 아는 이름 있는 키. */
const NAMED_KEYS = new Set([
  'Space',
  'Tab',
  'Backspace',
  'Delete',
  'Insert',
  'Return',
  'Enter',
  'Escape',
  'Up',
  'Down',
  'Left',
  'Right',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Capslock',
  'Numlock',
  'Scrolllock',
  'PrintScreen',
  'Plus',
  'numdec',
  'numadd',
  'numsub',
  'numdiv',
  'nummult'
])

const PUNCTUATION = new Set(`-=[]\\;',./\`~!@#$%^&*()_+{}|:"<>?`.split(''))

function isModifier(part: string): part is Modifier {
  return (MODIFIERS as readonly string[]).includes(part)
}

/**
 * Electron 가속기가 받아들이는 키 이름인지 확인한다.
 * 캡처 경로는 e.code 기반이라 여기 걸릴 일이 없지만, 손으로 편집된
 * settings.json이 들어오는 경로에서는 이 검사가 유일한 관문이다.
 */
function isValidKey(key: string): boolean {
  if (/^[A-Z0-9]$/.test(key)) return true
  if (F_KEY.test(key)) return true
  if (/^num[0-9]$/.test(key)) return true
  if (key.length === 1 && PUNCTUATION.has(key)) return true
  return NAMED_KEYS.has(key)
}

export function validateAccelerator(accelerator: string): Validation {
  const accel = typeof accelerator === 'string' ? accelerator.trim() : ''
  if (!accel) return { ok: false, reason: '빈 값입니다' }

  const parts = accel.split('+')
  const key = parts[parts.length - 1]
  const mods = parts.slice(0, -1)

  if (isModifier(key)) return { ok: false, reason: '일반 키가 없습니다' }
  if (key === 'Escape') return { ok: false, reason: 'Escape는 취소용으로 예약되어 있습니다' }
  if (!mods.every(isModifier)) return { ok: false, reason: '알 수 없는 수정자입니다' }
  if (!isValidKey(key)) return { ok: false, reason: '지원하지 않는 키입니다' }

  const hasStrong = mods.some((m) => (STRONG_MODIFIERS as readonly string[]).includes(m))
  if (!hasStrong && !F_KEY.test(key)) {
    return mods.includes('Shift')
      ? { ok: false, reason: 'Ctrl, Alt, Win 중 하나를 포함하세요' }
      : { ok: false, reason: '수정자가 없습니다' }
  }

  return { ok: true }
}

/** 임의의 문자열이 알려진 액션인지 확인한다. IPC 경계에서 payload를 신뢰하지 않기 위해 쓴다. */
export function isShortcutAction(value: unknown): value is ShortcutAction {
  return typeof value === 'string' && (SHORTCUT_ORDER as readonly string[]).includes(value)
}

/** 'Control+Shift+D' → 'Ctrl+Shift+D'. 저장은 Electron 표기, 표시는 Windows 표기. */
export function toDisplayAccelerator(accelerator: string): string {
  return accelerator
    .split('+')
    .map((part) => (part === 'Control' ? 'Ctrl' : part === 'Super' ? 'Win' : part))
    .join('+')
}

function keyFromCode(code: string): string | null {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit[0-9]$/.test(code)) return code.slice(5)
  if (/^Numpad[0-9]$/.test(code)) return `num${code.slice(6)}`
  if (F_KEY.test(code)) return code
  return CODE_TO_KEY[code] ?? null
}

/**
 * KeyboardEvent → 가속기 문자열. 수정자만 눌린 상태에서는 null을 반환해
 * 캡처가 계속 대기하게 한다.
 *
 * e.key가 아니라 e.code를 쓰는 이유: 한글 입력 모드에서 D를 누르면
 * e.key는 'ㅇ'이 되어 등록할 수 없는 문자열이 만들어진다. e.code는 입력기와 무관하다.
 */
export function fromKeyboardEvent(event: KeyEventLike): string | null {
  if (MODIFIER_CODES.has(event.code)) return null

  const key = keyFromCode(event.code)
  if (!key) return null

  const parts: string[] = []
  if (event.ctrlKey) parts.push('Control')
  if (event.altKey) parts.push('Alt')
  if (event.metaKey) parts.push('Super')
  if (event.shiftKey) parts.push('Shift')
  parts.push(key)

  return parts.join('+')
}

/**
 * settings.json에서 읽은 값을 온전한 설정으로 만든다. 반환값에는 중복이 없다 —
 * 중복이 남으면 시작 시 뒤쪽 액션의 등록이 조용히 실패한다.
 * 기존 사용자에게는 필드가 아예 없으므로 별도 마이그레이션이 필요 없다.
 */
export function normalizeShortcutConfig(raw: unknown): ShortcutConfig {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const result = {} as ShortcutConfig
  const taken = new Set<string>()
  const unresolved: ShortcutAction[] = []

  // 1) 저장된 값 중 문법이 유효하고 서로 겹치지 않는 것만 먼저 확정한다.
  for (const action of SHORTCUT_ORDER) {
    const candidate = stored[action]
    if (
      typeof candidate === 'string' &&
      validateAccelerator(candidate).ok &&
      !taken.has(candidate)
    ) {
      result[action] = candidate
      taken.add(candidate)
    } else {
      unresolved.push(action)
    }
  }

  // 2) 남은 액션은 기본값으로 채우되, 저장값이 그 기본값을 이미 선점했다면
  //    아직 비어 있는 다른 기본값을 준다. 어떤 기본값을 막고 있는 저장값의 주인은
  //    1)에서 이미 확정됐으므로, 남은 액션 수만큼의 빈 기본값이 항상 존재한다.
  const defaults = SHORTCUT_ORDER.map((action) => DEFAULT_SHORTCUTS[action])
  for (const action of unresolved) {
    const own = DEFAULT_SHORTCUTS[action]
    const accelerator = taken.has(own) ? (defaults.find((d) => !taken.has(d)) ?? own) : own
    result[action] = accelerator
    taken.add(accelerator)
  }

  return result
}
