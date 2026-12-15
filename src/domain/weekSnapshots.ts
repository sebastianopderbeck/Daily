import { dayKeyOf } from './days'
import type { MondaySnapshot, WeekSnapshots } from './types'
import { weekStartOf } from './weeks'

export const nextWeekSnapshots = (existing: WeekSnapshots | null, snapshot: MondaySnapshot): WeekSnapshots => {
  const week = weekStartOf(dayKeyOf(snapshot.takenAt))
  return existing?.week === week ? { ...existing, cierre: snapshot } : { week, inicio: snapshot, cierre: snapshot }
}
