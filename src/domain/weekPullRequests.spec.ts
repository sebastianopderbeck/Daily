import { aggregateTopics } from './weekTopics'
import { averageLeadTimeMs, formatAverageDays, formatDays, formatLeadTime, lineTotals, mergedInWeek, openAtWeekEnd, weekPrPanel } from './weekPullRequests'
import { at, pr, sampleDayFile, topicOn } from './__fixtures__/builders'
import type { DayFile, PullRequest } from './types'

const merged412 = pr({ number: 412, state: 'MERGED', createdAt: at('10:00', '2026-12-08'), mergedAt: at('12:00', '2026-12-11'), changedFiles: 64 })

const withMerged = (day: string, prs: PullRequest[]): DayFile =>
  sampleDayFile({ day, pullRequests: { open: [], mergedToday: prs, fetchedAt: '2026-12-11T13:55:00.000Z', error: null } })

const fridayWith = (item: PullRequest): DayFile => withMerged('2026-12-11', [item])
const saturdayWith = (item: PullRequest): DayFile => withMerged('2026-12-12', [item])

const lastWeekFile = sampleDayFile({ day: '2026-12-03', topics: [topicOn('2026-12-03', '09:00', '11:00')] })
const mondayFile = sampleDayFile({ day: '2026-12-07', topics: [topicOn('2026-12-07', '09:00', '10:00')] })

const fridayWithOpen = sampleDayFile({
  day: '2026-12-11',
  pullRequests: {
    open: [
      pr({ number: 421, createdAt: at('18:00', '2026-12-09') }),
      pr({ number: 398, createdAt: at('18:00', '2026-11-26') }),
      pr({ number: 418, isDraft: true, reviewDecision: null, createdAt: at('18:00', '2026-12-10') }),
    ],
    mergedToday: [],
    fetchedAt: '2026-12-11T13:55:00.000Z',
    error: null,
  },
})

describe('mergedInWeek', () => {
  it('counts a PR merged once even if two days list it', () => {
    expect(mergedInWeek([fridayWith(merged412), saturdayWith(merged412)]).map((item) => item.number)).toEqual([412])
  })

  it('keeps the version from the newest file', () => {
    const newer = { ...merged412, title: 'Nuevo título' }
    expect(mergedInWeek([saturdayWith(newer), fridayWith(merged412)])[0]?.title).toBe('Nuevo título')
  })

  it('orders from the most recent merge to the oldest', () => {
    const older = pr({ number: 1, state: 'MERGED', mergedAt: at('09:00', '2026-12-09') })
    expect(mergedInWeek([withMerged('2026-12-09', [older]), fridayWith(merged412)]).map((item) => item.number)).toEqual([412, 1])
  })
})

describe('openAtWeekEnd', () => {
  it('takes the open PRs of the last file', () => {
    expect(openAtWeekEnd([fridayWithOpen, withMerged('2026-12-10', [])]).map((item) => item.number)).toEqual([421, 398, 418])
    expect(openAtWeekEnd([withMerged('2026-12-10', []), fridayWithOpen])).toHaveLength(3)
    expect(openAtWeekEnd([])).toEqual([])
  })
})

describe('lead time', () => {
  it('tells how long each merge took', () => {
    expect(formatLeadTime(at('12:00', '2026-12-11').getTime() - at('10:00', '2026-12-08').getTime())).toBe('3 días')
    expect(formatLeadTime(5 * 3_600_000)).toBe('mismo día')
    expect(formatLeadTime(30 * 3_600_000)).toBe('1 día')
    expect(formatAverageDays(2.6 * 86_400_000)).toBe('2,6 días')
    expect(formatAverageDays(2 * 86_400_000)).toBe('2 días')
    expect(formatAverageDays(86_400_000)).toBe('1 día')
    expect(averageLeadTimeMs([])).toBeNull()
  })

  it('says same day for an average under one day', () => {
    expect(formatAverageDays(0.4 * 86_400_000)).toBe('mismo día')
    expect(formatAverageDays(0.97 * 86_400_000)).toBe('mismo día')
    expect(formatAverageDays(0)).toBe('mismo día')
  })

  it('writes a difference in days with one decimal', () => {
    expect(formatDays(0.4 * 86_400_000)).toBe('0,4 días')
    expect(formatDays(86_400_000)).toBe('1 día')
    expect(formatDays(2.6 * 86_400_000)).toBe('2,6 días')
  })

  it('averages only the merged PRs', () => {
    const day = 86_400_000
    const quick = pr({ createdAt: at('10:00', '2026-12-08'), mergedAt: at('10:00', '2026-12-09') })
    const slow = pr({ createdAt: at('10:00', '2026-12-08'), mergedAt: at('10:00', '2026-12-11') })
    expect(averageLeadTimeMs([quick, slow, pr()])).toBe(2 * day)
    expect(averageLeadTimeMs([pr()])).toBeNull()
  })
})

describe('lineTotals', () => {
  it('adds up the lines', () => {
    expect(lineTotals([pr({ additions: 1000, deletions: 300 }), pr({ additions: 240, deletions: 80 })])).toEqual({ additions: '+1.240', deletions: '−380' })
  })
})

describe('weekPrPanel', () => {
  it('lists the merged PRs with their time with Claude across weeks', () => {
    const panel = weekPrPanel({
      files: [fridayWith(merged412)],
      allTopics: aggregateTopics([lastWeekFile, mondayFile], true),
      until: at('18:00', '2026-12-11'),
    })
    expect(panel.merged[0]).toMatchObject({
      key: 'acme/web-app#412',
      meta: 'web-app · 64 archivos',
      when: 'Vie 11 · 3 días',
      claudeTime: '3 h con Claude',
      additions: '+100',
      deletions: '−20',
    })
  })

  it('has no time with Claude when no topic matches the branch', () => {
    const other = aggregateTopics([sampleDayFile({ day: '2026-12-07', topics: [topicOn('2026-12-07', '09:00', '10:00', { branch: 'feat/y' })] })], true)
    const panel = weekPrPanel({ files: [fridayWith(merged412)], allTopics: other, until: at('18:00', '2026-12-11') })
    expect(panel.merged[0]?.claudeTime).toBeNull()
  })

  it('never matches a topic on the default branch', () => {
    const onMain = aggregateTopics([sampleDayFile({ day: '2026-12-07', topics: [topicOn('2026-12-07', '09:00', '10:00', { branch: 'main' })] })], true)
    const panel = weekPrPanel({ files: [fridayWith({ ...merged412, branch: 'main' })], allTopics: onMain, until: at('18:00', '2026-12-11') })
    expect(panel.merged[0]?.claudeTime).toBeNull()
  })

  it('lists what is still open, oldest first', () => {
    const panel = weekPrPanel({ files: [fridayWithOpen], allTopics: [], until: at('18:00', '2026-12-11') })
    expect(panel.waiting.map((item) => `${item.number} ${item.meta} ${item.stale}`)).toEqual([
      '398 web-app · hace 15 días true',
      '421 web-app · hace 2 días true',
    ])
    expect(panel.drafts.map((item) => item.number)).toEqual([418])
  })

  it('never marks a draft as overdue, however old', () => {
    const oldDraft = pr({ number: 57, isDraft: true, reviewDecision: null, createdAt: at('18:00', '2026-11-20') })
    const friday = sampleDayFile({ day: '2026-12-11', pullRequests: { open: [oldDraft], mergedToday: [], fetchedAt: '2026-12-11T13:55:00.000Z', error: null } })
    const panel = weekPrPanel({ files: [friday], allTopics: [], until: at('18:00', '2026-12-11') })
    expect(panel.drafts.map((item) => `${item.number} ${item.meta} ${item.stale}`)).toEqual(['57 web-app · hace 21 días false'])
  })
})
