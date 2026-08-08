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

export function readSettings(): Settings {
  const filePath = getSettingsPath()
  if (!existsSync(filePath)) return {}
  try {
    return JSON.parse(readFileSync(filePath, 'utf-8')) as Settings
  } catch {
    return {}
  }
}

export function writeSettings(settings: Settings): void {
  writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf-8')
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const current = readSettings()
  const next = { ...current, ...patch }
  writeSettings(next)
  return next
}
