import { adjacentDays, landingDay, navigableDays, parseHash, routeToHash } from './navigation'
import { sampleDayFile } from './__fixtures__/builders'

const withSessions = (day: string, sessions: number) => sampleDayFile({ day, stats: { ...sampleDayFile().stats, sessions } })

describe('navigableDays', () => {
  it('keeps business days and only the weekend days with work', () => {
    const days = { '2026-12-13': withSessions('2026-12-13', 2), '2026-12-11': withSessions('2026-12-11', 0), '2026-12-12': withSessions('2026-12-12', 0) }
    expect(navigableDays(days)).toEqual(['2026-12-11', '2026-12-13'])
  })
})

describe('landingDay', () => {
  const idle = (day: string) =>
    sampleDayFile({ day, stats: { ...sampleDayFile().stats, sessions: 0 }, script: { ayer: [], hoy: [], necesito: [], source: 'rules' } })

  it('opens the last day with work up to the previous business day', () => {
    expect(landingDay('2026-12-15', { '2026-12-11': withSessions('2026-12-11', 2), '2026-12-14': idle('2026-12-14') })).toBe('2026-12-11')
  })

  it('counts a day whose text carries the weekend work as worked', () => {
    const friday = sampleDayFile({ day: '2026-12-11', stats: { ...sampleDayFile().stats, sessions: 0 } })
    expect(landingDay('2026-12-14', { '2026-12-10': withSessions('2026-12-10', 2), '2026-12-11': friday })).toBe('2026-12-11')
  })
})

describe('adjacentDays', () => {
  it('finds the previous and next navigable days', () => {
    expect(adjacentDays(['2026-12-10', '2026-12-11', '2026-12-14'], '2026-12-11')).toEqual({ previous: '2026-12-10', next: '2026-12-14' })
    expect(adjacentDays(['2026-12-10'], '2026-12-10')).toEqual({ previous: null, next: null })
  })
})

describe('parseHash', () => {
  it('reads the three views', () => {
    expect(parseHash('#/2026-12-10')).toEqual({ day: '2026-12-10', view: 'resumen' })
    expect(parseHash('#/2026-12-10/daily')).toEqual({ day: '2026-12-10', view: 'daily' })
    expect(parseHash('#/2026-12-10/tema/acme-web-app--feat-x')).toEqual({
      day: '2026-12-10',
      view: 'tema',
      topicId: 'acme-web-app--feat-x',
    })
  })

  it('ignores anything else', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/hola')).toBeNull()
  })
})

describe('routeToHash', () => {
  it('is the inverse of parseHash', () => {
    expect(routeToHash({ day: '2026-12-10', view: 'tema', topicId: 'a--b' })).toBe('#/2026-12-10/tema/a--b')
    expect(routeToHash({ day: '2026-12-10', view: 'daily' })).toBe('#/2026-12-10/daily')
    expect(routeToHash({ day: '2026-12-10', view: 'resumen' })).toBe('#/2026-12-10')
  })
})
