// 전역 단축키의 단일 출처. 메인(등록)·프리로드(브리지)·렌더러(표시) 모두 여기를 본다.
// electron에 의존하지 않으므로 세 프로세스 어디서든 import할 수 있고 테스트도 그대로 돈다.

export type ShortcutAction = 'toggleWidget' | 'quickAdd' | 'openDesktop'

export type ShortcutConfig = Record<ShortcutAction, string>

/** 도움말 패널 표시 순서. 기존 SHORTCUTS 배열 순서를 그대로 옮긴 것. */
export const SHORTCUT_ORDER: readonly ShortcutAction[] = ['openDesktop', 'quickAdd', 'toggleWidget']

export const DEFAULT_SHORTCUTS: ShortcutConfig = {
  toggleWidget: 'Control+Shift+D',
  quickAdd: 'Control+Shift+N',
  openDesktop: 'Control+Shift+M',
}

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  openDesktop: '데스크톱 화면 열기',
  quickAdd: '빠른 추가 (팝업)',
  toggleWidget: '위젯 표시 / 숨김',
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
  'MetaRight',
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
  NumpadMultiply: 'nummult',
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
  'nummult',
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

/** 'Control+Shift+D' → 'Ctrl+Shift+D'. 저장은 Electron 표기, 표시는 Windows 표기. */
export function toDisplay(accelerator: string): string {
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
 * settings.json에서 읽은 값을 온전한 설정으로 만든다.
 * 누락·타입 오류·문법 오류·항목 간 중복은 모두 해당 항목만 기본값으로 되돌린다.
 * 기존 사용자에게는 필드가 아예 없으므로 별도 마이그레이션이 필요 없다.
 */
export function normalizeConfig(raw: unknown): ShortcutConfig {
  const stored = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const result = {} as ShortcutConfig
  const taken = new Set<string>()

  for (const action of SHORTCUT_ORDER) {
    const candidate = stored[action]
    const usable =
      typeof candidate === 'string' &&
      validateAccelerator(candidate).ok &&
      !taken.has(candidate)

    const accelerator = usable ? (candidate as string) : DEFAULT_SHORTCUTS[action]
    result[action] = accelerator
    taken.add(accelerator)
  }

  return result
}
