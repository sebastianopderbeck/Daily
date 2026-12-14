import type { TimeRange } from './types'

export const mergeIntervals = (intervals: TimeRange[]): TimeRange[] =>
  [...intervals]
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .reduce<TimeRange[]>((merged, interval) => {
      const last = merged.at(-1)
      if (last && interval.start.getTime() <= last.end.getTime()) {
        last.end = new Date(Math.max(last.end.getTime(), interval.end.getTime()))
        return merged
      }
      return [...merged, { start: interval.start, end: interval.end }]
    }, [])

export const unionMs = (intervals: TimeRange[]): number =>
  mergeIntervals(intervals).reduce((total, interval) => total + interval.end.getTime() - interval.start.getTime(), 0)
