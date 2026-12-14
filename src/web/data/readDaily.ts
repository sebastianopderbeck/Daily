import type { DayFile, DayKey } from '../../domain/types'
import { reviveDates } from '../../domain/dayFileCodec'

declare global {
  interface Window {
    __DAILY__?: unknown
  }
}

export interface DailyData {
  generatedAt: string
  days: Record<DayKey, DayFile>
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export const readDaily = (): DailyData | null => {
  const raw = window.__DAILY__
  if (!isRecord(raw) || typeof raw.generatedAt !== 'string' || !isRecord(raw.days)) return null
  const days = JSON.parse(JSON.stringify(raw.days), reviveDates) as Record<DayKey, DayFile>
  return Object.keys(days).length > 0 ? { generatedAt: raw.generatedAt, days } : null
}
