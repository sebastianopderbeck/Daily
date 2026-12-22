import { pathToFileURL } from 'node:url'
import type { DayKey } from '../domain/types'
import { dayKeyOf, dayRange } from '../domain/days'
import { daysToCloseWeek, isWeekCloseDay } from '../domain/weekClose'
import { writeDayFile } from './site'
import {
  buildPeriodFile,
  collectPeriod,
  fetchLinkedResult,
  fetchMondayResult,
  publishSite,
  readState,
  recordSnapshot,
  rulesScriptFor,
  type DailyDeps,
  type Period,
} from './periods'

export const closingPeriod = (key: DayKey, today: DayKey, now: Date): Period => ({
  kind: 'dia',
  key,
  range: key === today ? { start: dayRange(today).start, end: now } : dayRange(key),
})

export const skipsLateWeekClose = ({ now, log }: Pick<DailyDeps, 'now' | 'log'>, scheduled: boolean): boolean => {
  if (!scheduled || isWeekCloseDay(dayKeyOf(now()))) return false
  log('[daily] semana: hoy no es viernes, no hago nada')
  return true
}

export const runWeekClose = async (
  deps: DailyDeps,
  { scheduled = false, noOpen = false }: { scheduled?: boolean; noOpen?: boolean },
): Promise<{ generated: DayKey[]; opened: string | null }> => {
  if (skipsLateWeekClose(deps, scheduled)) return { generated: [], opened: null }
  const now = deps.now()
  const today = dayKeyOf(now)
  const { lastCovered } = await readState(deps.home)
  const days = daysToCloseWeek({ today, lastCovered })
  deps.log(`[daily] semana ${now.toISOString()}: genero ${days.join(', ')}`)

  const monday = await fetchMondayResult(deps)
  const collected = await Promise.all(days.map((day) => collectPeriod(deps, closingPeriod(day, today, now))))
  const linked = await fetchLinkedResult(deps, collected, monday)
  await recordSnapshot(deps, monday, linked, now)
  const topicsByDay = new Map(collected.map((item) => [item.key, item.topics]))

  for (const item of collected) {
    const written = rulesScriptFor(deps, item, topicsByDay, monday, now)
    await writeDayFile(deps.home, buildPeriodFile(deps, item, monday, linked, written, now))
    const errors = [item.github.error, monday.error, linked.error].filter((error): error is string => error !== null)
    errors.forEach((error) => deps.log(`[daily] ${item.key}: ${error}`))
    deps.log(`[daily] ${item.key}: ${item.topics.length} temas, texto ${written.script.source}`)
  }

  const indexPath = await publishSite(deps, now, 'semana')
  if (noOpen) return { generated: days, opened: null }
  const url = pathToFileURL(indexPath).href
  await deps.open(url)
  return { generated: days, opened: url }
}
