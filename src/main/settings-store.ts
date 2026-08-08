import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'
import type { ShortcutConfig } from '../shared/shortcuts'

export interface WidgetBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface ExtraWidget {
  id: string
  tag: string
  bounds: WidgetBounds
}

export interface Settings {
  widget?: WidgetBounds
  extraWidgets?: ExtraWidget[]
  clickThrough?: boolean
  /**
   * 손으로 편집됐거나 일부만 저장된 경우까지 감안해 Partial로 둔다.
   * 읽는 쪽에서 normalizeConfig()로 채우므로 별도 마이그레이션은 필요 없다.
   */
  shortcuts?: Partial<ShortcutConfig>
}

function getSettingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

/**
 * 파일이 아직 없는 것(정상)과 있는데 읽지 못하는 것(손상)을 구분한다.
 * 이 구분이 없으면 손상된 파일을 빈 설정으로 착각해 통째로 덮어쓰게 된다.
 */
type SettingsRead = { ok: true; settings: Settings } | { ok: false }

function readSettingsOrFail(): SettingsRead {
  const filePath = getSettingsPath()
  if (!existsSync(filePath)) return { ok: true, settings: {} }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { ok: false }
    return { ok: true, settings: parsed as Settings }
  } catch {
    return { ok: false }
  }
}

export function readSettings(): Settings {
  const result = readSettingsOrFail()
  return result.ok ? result.settings : {}
}

export function writeSettings(settings: Settings): void {
  writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf-8')
}

/**
 * 기존 설정 위에 patch를 얕게 병합해 저장한다.
 *
 * 기존 파일을 읽지 못하면 저장을 **거부하고 null을 반환한다.** 손상된 파일을 빈 객체로
 * 취급해 덮어쓰면 위젯 위치, 추가 위젯 목록, 클릭 통과 설정이 영구 소실된다. 손상 파일을
 * 그대로 남겨 두어야 사용자가 복구할 수 있다.
 */
export function updateSettings(patch: Partial<Settings>): Settings | null {
  const current = readSettingsOrFail()
  if (!current.ok) return null

  const next = { ...current.settings, ...patch }
  writeSettings(next)
  return next
}
