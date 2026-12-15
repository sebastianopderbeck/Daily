import { at, pr } from './__fixtures__/builders'
import { weekTiles } from './weekTiles'
import type { WeekMetrics } from './weekComparison'
import type { PullRequest } from './types'

const HOUR = 3_600_000
const DAY = 86_400_000
const until = at('18:00', '2026-12-11')

const metrics = (overrides: Partial<WeekMetrics> = {}): WeekMetrics => ({ workMs: 8 * HOUR, merged: 3, leadTimeMs: DAY, ...overrides })

const mergedPr = pr({ number: 412, additions: 1240, deletions: 380, state: 'MERGED', mergedAt: at('12:00', '2026-12-10') })

interface Overrides {
  current?: WeekMetrics
  previous?: WeekMetrics | null
  merged?: PullRequest[]
  waiting?: PullRequest[]
  daysWithWork?: number
}

const build = ({ current = metrics(), previous = null, merged = [mergedPr], waiting = [], daysWithWork = 4 }: Overrides = {}) =>
  weekTiles({ current, previous, merged, waiting, daysWithWork, until })

describe('weekTiles without comparison', () => {
  const tiles = build({ waiting: [pr({ number: 421, createdAt: at('09:00', '2026-12-10') })] })

  it('returns the four tiles in order', () => {
    expect(tiles.map((tile) => tile.id)).toEqual(['time', 'merged', 'lead', 'waiting'])
    expect(tiles.map((tile) => tile.label)).toEqual(['Tiempo con Claude', 'PRs mergeados', 'De abierto a mergeado', 'Esperando review'])
  })

  it('describes time with the days that had work', () => {
    expect(tiles[0]).toMatchObject({ value: '8 h', detail: '4 días con trabajo' })
    expect(tiles[0]?.comparison).toBeUndefined()
  })

  it('uses the singular for one day with work', () => {
    expect(build({ daysWithWork: 1 })[0]?.detail).toBe('1 día con trabajo')
  })

  it('describes merged PRs with their lines', () => {
    expect(tiles[1]).toMatchObject({ value: '3', detail: '+1.240 −380 líneas' })
  })

  it('describes lead time with the merged count', () => {
    expect(tiles[2]).toMatchObject({ value: '1 día', detail: 'Promedio de 1 mergeado' })
  })

  it('describes the oldest waiting PR', () => {
    expect(tiles[3]).toMatchObject({ value: '1', detail: 'El más viejo: #421, hace 33 h' })
  })
})

describe('weekTiles with comparison', () => {
  it('shows a time increase as good', () => {
    const tiles = build({ previous: metrics({ workMs: 5.75 * HOUR }) })
    expect(tiles[0]?.comparison).toEqual({ text: '▲ 2 h 15 m vs semana anterior', tone: 'good' })
    expect(tiles[0]?.detail).toBe('')
  })

  it('shows a time decrease as bad', () => {
    const tiles = build({ previous: metrics({ workMs: 9 * HOUR }) })
    expect(tiles[0]?.comparison).toEqual({ text: '▼ 1 h vs semana anterior', tone: 'bad' })
  })

  it('shows merged increase as good and keeps the lines detail', () => {
    const tiles = build({ previous: metrics({ merged: 2 }) })
    expect(tiles[1]?.comparison).toEqual({ text: '▲ 1 vs semana anterior', tone: 'good' })
    expect(tiles[1]?.detail).toBe('+1.240 −380 líneas')
  })

  it('shows a merged decrease as bad', () => {
    expect(build({ previous: metrics({ merged: 5 }) })[1]?.comparison).toEqual({ text: '▼ 2 vs semana anterior', tone: 'bad' })
  })

  it('shows a lead time decrease as good', () => {
    const tiles = build({ previous: metrics({ leadTimeMs: 1.8 * DAY }) })
    expect(tiles[2]?.comparison).toEqual({ text: '▼ 0,8 días vs semana anterior', tone: 'good' })
    expect(tiles[2]?.detail).toBe('')
  })

  it('shows a lead time increase as bad', () => {
    const tiles = build({ previous: metrics({ leadTimeMs: 0.5 * DAY }) })
    expect(tiles[2]?.comparison).toEqual({ text: '▲ 0,5 días vs semana anterior', tone: 'bad' })
  })

  it('says same day for an average under one day and keeps the difference in days', () => {
    const tiles = build({ current: metrics({ leadTimeMs: 0.4 * DAY }), previous: metrics({ leadTimeMs: 0.9 * DAY }) })
    expect(tiles[2]?.value).toBe('mismo día')
    expect(tiles[2]?.comparison).toEqual({ text: '▼ 0,5 días vs semana anterior', tone: 'good' })
  })

  it('reports no difference as neutral on every tile', () => {
    const tiles = build({ previous: metrics() })
    const neutral = { text: 'Igual que la semana anterior', tone: 'neutral' }
    expect(tiles.slice(0, 3).map((tile) => tile.comparison)).toEqual([neutral, neutral, neutral])
  })

  it('treats a difference under the shown precision as no difference', () => {
    const tiles = build({ previous: metrics({ workMs: 8 * HOUR + 10_000, leadTimeMs: DAY + 0.02 * DAY }) })
    expect(tiles[0]?.comparison?.tone).toBe('neutral')
    expect(tiles[2]?.comparison?.tone).toBe('neutral')
  })

  it('does not compare lead time when the previous week had no merged PRs', () => {
    const tiles = build({ previous: metrics({ leadTimeMs: null }) })
    expect(tiles[2]?.comparison).toBeUndefined()
    expect(tiles[2]?.detail).toBe('Promedio de 1 mergeado')
  })

  it('never compares the waiting tile', () => {
    expect(build({ previous: metrics() })[3]?.comparison).toBeUndefined()
  })
})

describe('weekTiles without merged PRs', () => {
  const tiles = build({ current: metrics({ merged: 0, leadTimeMs: null }), previous: metrics(), merged: [] })

  it('shows a dash and no comparison for lead time', () => {
    expect(tiles[2]).toMatchObject({ value: '—', detail: 'Sin PRs mergeados' })
    expect(tiles[2]?.comparison).toBeUndefined()
  })
})

describe('weekTiles waiting', () => {
  it('shows nothing waiting without alert', () => {
    const tile = build({ waiting: [] })[3]
    expect(tile).toMatchObject({ value: '0', detail: 'Nada esperando review' })
    expect(tile?.alert).toBeFalsy()
  })

  it('picks the earliest created as the oldest and alerts when stale', () => {
    const waiting = [pr({ number: 421, createdAt: at('09:00', '2026-12-10') }), pr({ number: 398, createdAt: at('09:00', '2026-12-01') })]
    const tile = build({ waiting })[3]
    expect(tile).toMatchObject({ value: '2', detail: 'El más viejo: #398, hace 10 días', alert: true })
  })

  it('does not alert when the oldest is within the threshold', () => {
    const tile = build({ waiting: [pr({ number: 430, createdAt: at('17:00', '2026-12-11') })] })[3]
    expect(tile?.alert).toBeFalsy()
  })
})
