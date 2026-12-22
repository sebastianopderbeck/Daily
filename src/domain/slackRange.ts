import type { DailySchedule, SlackRequest, TimeRange } from './types'
import { dailyWindow } from './dailyWindows'
import { targetDaily } from './schedule'
import { MAX_WINDOW_LOOKBACK_DAYS } from './thresholds'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

export const slackReadRange = ({ readUntil, schedule, now }: { readUntil: Date | null; schedule: DailySchedule; now: Date }): TimeRange => {
  const floor = now.getTime() - MAX_WINDOW_LOOKBACK_DAYS * DAY_MS
  const wanted = readUntil ?? dailyWindow(schedule, targetDaily(schedule, now))?.start ?? new Date(now.getTime() - DAY_MS)
  return { start: new Date(Math.max(wanted.getTime(), floor)), end: now }
}

export const requestsInRange = (requests: SlackRequest[], range: TimeRange): SlackRequest[] =>
  requests.filter((request) => request.at.getTime() >= range.start.getTime())
