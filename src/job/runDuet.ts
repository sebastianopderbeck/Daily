import type { DayKey } from '../domain/types'
import { dayKeyOf } from '../domain/days'
import { dailyWindow } from '../domain/dailyWindows'
import { duetPublicationAt, sessionsFileName, weekFileName } from '../domain/duetPublication'
import { weekSummaryForDuet, windowSummary, type DuetWeekSummary, type DuetWindowSummary, type WeekSource } from '../domain/duetSummary'
import { slackReadRange } from '../domain/slackRange'
import { daysToCloseWeek } from '../domain/weekClose'
import { filesOfWeek } from '../domain/weeks'
import { closingPeriod } from './runWeekClose'
import { collectPeriod, messageOf, readState, type CollectedPeriod, type DailyDeps, type Period } from './periods'
import { readPendingFile, readRecentDayFiles } from './site'

const prsOf = ({ github }: CollectedPeriod) => [...github.open, ...github.mergedToday]

const collectLogged = async (deps: DailyDeps, period: Period): Promise<CollectedPeriod> => {
  const collected = await collectPeriod(deps, period)
  if (collected.github.error) deps.log(`[daily] duet: ${period.key}: ${collected.github.error}`)
  return collected
}

const slackStartFor = async ({ home, config, log }: DailyDeps, now: Date): Promise<Date> => {
  const previous = await readPendingFile(home).catch((error: unknown) => {
    log(`[daily] duet: no pude leer pendientes.json (${messageOf(error)})`)
    return null
  })
  return slackReadRange({ readUntil: previous?.readUntil ?? null, schedule: config.schedule, now }).start
}

const collectWindow = async (deps: DailyDeps, day: DayKey, now: Date): Promise<DuetWindowSummary | null> => {
  const { schedule, slack } = deps.config
  const range = dailyWindow(schedule, day)
  if (!range) return null
  const collected = await collectLogged(deps, { kind: 'ventana', key: day, range })
  return windowSummary({
    day,
    range,
    topics: collected.topics,
    prs: prsOf(collected),
    slack: slack ? { start: await slackStartFor(deps, now), channels: slack.channels } : null,
    now,
  })
}

const collectWeek = async (deps: DailyDeps, week: DayKey, now: Date): Promise<DuetWeekSummary> => {
  const today = dayKeyOf(now)
  const { lastCovered } = await readState(deps.home)
  const days = daysToCloseWeek({ today, lastCovered }).filter((day) => day >= week)
  const collected = await Promise.all(days.map((day) => collectLogged(deps, closingPeriod(day, today, now))))
  const stored = await readRecentDayFiles(deps.home)
  const byDay = Object.fromEntries(stored.filter(({ day }) => !days.includes(day)).map((file) => [file.day, file]))
  const sources: WeekSource[] = [
    ...filesOfWeek(byDay, week).map(({ day, topics, topicSummaries, pullRequests }) => ({
      day,
      topics,
      topicSummaries,
      prs: [...pullRequests.open, ...pullRequests.mergedToday],
    })),
    ...collected.map((item) => ({ day: item.key, topics: item.topics, topicSummaries: {}, prs: prsOf(item) })),
  ]
  return weekSummaryForDuet({ week, sources, now })
}

export const runDuet = async (deps: DailyDeps, { scheduled = false }: { scheduled?: boolean } = {}): Promise<string | null> => {
  const { schedule, weekClose, duet, binaries } = deps.config
  if (!duet) throw new Error('config.json: falta o es inválido "duet.folderId"')
  const now = deps.now()
  const publication = duetPublicationAt({ schedule, weekClose, now, scheduled })
  if (!publication) {
    deps.log('[daily] duet: ya pasó la hora de publicar, no hago nada')
    return null
  }
  const [title, summary] =
    publication.kind === 'semana'
      ? [weekFileName(publication.week), await collectWeek(deps, publication.week, now)]
      : [sessionsFileName(publication.day), await collectWindow(deps, publication.day, now)]
  if (!summary) return null
  await deps.publishToDrive({ run: deps.run, claudeBin: binaries.claude, folderId: duet.folderId, title, content: JSON.stringify(summary, null, 2) })
  return title
}
