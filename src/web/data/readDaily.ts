import type { DailySchedule, DayFile, DayKey, Landing, PendingFile, WeekSnapshots } from '../../domain/types'
import { fromStoredFile, reviveDates, type StoredDayFile } from '../../domain/dayFileCodec'
import { pendingFileFrom } from '../../domain/pendingFileCodec'
import { scheduleOrDefault } from '../../domain/schedule'

declare global {
  interface Window {
    __DAILY__?: unknown
  }
}

export interface DailyData {
  generatedAt: string
  repoDir: string | null
  schedule: DailySchedule
  days: Record<DayKey, DayFile>
  windows: Record<DayKey, DayFile>
  weeks: Record<DayKey, WeekSnapshots>
  landing: Landing | null
  pendientes: PendingFile | null
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const filesOf = (value: unknown): Record<DayKey, DayFile> => {
  if (!isRecord(value)) return {}
  const stored = JSON.parse(JSON.stringify(value), reviveDates) as Record<DayKey, StoredDayFile>
  return Object.fromEntries(Object.entries(stored).map(([day, file]) => [day, fromStoredFile(file)]))
}

const weeksOf = (value: unknown): Record<DayKey, WeekSnapshots> =>
  isRecord(value) ? (JSON.parse(JSON.stringify(value), reviveDates) as Record<DayKey, WeekSnapshots>) : {}

const landingOf = (value: unknown): Landing | null => (value === 'semana' ? value : null)

export const readDaily = (): DailyData | null => {
  const raw = window.__DAILY__
  if (!isRecord(raw) || typeof raw.generatedAt !== 'string' || !isRecord(raw.days)) return null
  const days = filesOf(raw.days)
  if (Object.keys(days).length === 0) return null
  return {
    generatedAt: raw.generatedAt,
    repoDir: typeof raw.repoDir === 'string' ? raw.repoDir : null,
    schedule: scheduleOrDefault(raw.schedule),
    days,
    windows: filesOf(raw.windows),
    weeks: weeksOf(raw.weeks),
    landing: landingOf(raw.landing),
    pendientes: pendingFileFrom(raw.pendientes),
  }
}
