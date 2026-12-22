import {
  adjacentDays,
  dayForWeek,
  dayForWindow,
  landingDay,
  landingRoute,
  navigableDays,
  navigableWindows,
  navigationDirection,
  returnsToSummary,
  parseHash,
  parsePeriod,
  routeToHash,
  switchRoute,
  weekForDay,
  windowForDay,
} from './navigation'
import type { Route } from './navigation'
import { sampleDayFile, sampleWindowFile } from './__fixtures__/builders'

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
    expect(parseHash('#/2026-12-10')).toEqual({ period: 'dia', day: '2026-12-10', view: 'resumen' })
    expect(parseHash('#/2026-12-10/daily')).toEqual({ period: 'dia', day: '2026-12-10', view: 'daily' })
    expect(parseHash('#/2026-12-10/tema/acme-web-app--feat-x')).toEqual({
      period: 'dia',
      day: '2026-12-10',
      view: 'tema',
      topicId: 'acme-web-app--feat-x',
    })
  })

  it('reads the window routes', () => {
    expect(parseHash('#/ventana/2026-12-14')).toEqual({ period: 'ventana', day: '2026-12-14', view: 'resumen' })
    expect(parseHash('#/ventana/2026-12-14/tema/a--b')).toEqual({ period: 'ventana', day: '2026-12-14', view: 'tema', topicId: 'a--b' })
  })

  it('reads the pending route', () => {
    expect(parseHash('#/pendientes/2026-12-10')).toEqual({ period: 'pendientes', day: '2026-12-10', view: 'resumen' })
    expect(parseHash('#/pendientes/2026-12-10/daily')).toBeNull()
  })

  it('ignores anything else', () => {
    expect(parseHash('#/ventana')).toBeNull()
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/hola')).toBeNull()
  })
})

describe('routeToHash', () => {
  it('is the inverse of parseHash', () => {
    expect(routeToHash({ period: 'dia', day: '2026-12-10', view: 'tema', topicId: 'a--b' })).toBe('#/2026-12-10/tema/a--b')
    expect(routeToHash({ period: 'dia', day: '2026-12-10', view: 'daily' })).toBe('#/2026-12-10/daily')
    expect(routeToHash({ period: 'dia', day: '2026-12-10', view: 'resumen' })).toBe('#/2026-12-10')
    expect(routeToHash({ period: 'ventana', day: '2026-12-14', view: 'daily' })).toBe('#/ventana/2026-12-14/daily')
    expect(routeToHash({ period: 'ventana', day: '2026-12-14', view: 'resumen' })).toBe('#/ventana/2026-12-14')
    expect(routeToHash({ period: 'pendientes', day: '2026-12-10', view: 'resumen' })).toBe('#/pendientes/2026-12-10')
  })
})

describe('windows and days', () => {
  const days = { '2026-12-10': sampleDayFile({ day: '2026-12-10' }), '2026-12-11': sampleDayFile({ day: '2026-12-11' }) }
  const windows = { '2026-12-14': sampleWindowFile(), '2026-12-11': sampleWindowFile({ day: '2026-12-11' }) }

  it('orders the windows', () => {
    expect(navigableWindows(windows)).toEqual(['2026-12-11', '2026-12-14'])
  })

  it('maps a day to the window of the next daily', () => {
    expect(windowForDay('2026-12-11', ['2026-12-11', '2026-12-14'])).toBe('2026-12-14')
    expect(windowForDay('2026-12-15', ['2026-12-11', '2026-12-14'])).toBe('2026-12-14')
    expect(windowForDay('2026-12-11', [])).toBeNull()
  })

  it('maps a window to the last day before its daily', () => {
    expect(dayForWindow('2026-12-14', ['2026-12-10', '2026-12-11'])).toBe('2026-12-11')
    expect(dayForWindow('2026-12-09', ['2026-12-10', '2026-12-11'])).toBe('2026-12-11')
    expect(dayForWindow('2026-12-14', [])).toBeNull()
  })

  it('lands on the last window, or today without windows', () => {
    expect(landingRoute('ventana', '2026-12-14', days, windows)).toEqual({ period: 'ventana', day: '2026-12-14', view: 'resumen' })
    expect(landingRoute('ventana', '2026-12-14', {}, {})).toEqual({ period: 'ventana', day: '2026-12-14', view: 'resumen' })
    expect(landingRoute('dia', '2026-12-14', days, windows)).toEqual({ period: 'dia', day: '2026-12-11', view: 'resumen' })
  })

  it('switches to the summary of the other view', () => {
    expect(switchRoute({ period: 'dia', day: '2026-12-11', view: 'tema', topicId: 'x' }, 'ventana', days, windows)).toEqual({
      period: 'ventana',
      day: '2026-12-14',
      view: 'resumen',
    })
    expect(switchRoute({ period: 'ventana', day: '2026-12-14', view: 'resumen' }, 'dia', days, windows)).toEqual({
      period: 'dia',
      day: '2026-12-11',
      view: 'resumen',
    })
    expect(switchRoute({ period: 'dia', day: '2026-12-11', view: 'resumen' }, 'ventana', days, {})).toEqual({
      period: 'ventana',
      day: '2026-12-11',
      view: 'resumen',
    })
  })

  it('keeps the day when switching to and from pending', () => {
    expect(switchRoute({ period: 'dia', day: '2026-12-10', view: 'resumen' }, 'pendientes', days, windows)).toEqual({
      period: 'pendientes',
      day: '2026-12-10',
      view: 'resumen',
    })
    expect(switchRoute({ period: 'pendientes', day: '2026-12-10', view: 'resumen' }, 'dia', days, windows)).toEqual({
      period: 'dia',
      day: '2026-12-10',
      view: 'resumen',
    })
  })

  it('lands on pending at the landing day', () => {
    expect(landingRoute('pendientes', '2026-12-14', days, windows)).toEqual({ period: 'pendientes', day: '2026-12-11', view: 'resumen' })
  })

  it('reads a stored view', () => {
    expect(parsePeriod('ventana')).toBe('ventana')
    expect(parsePeriod('dia')).toBe('dia')
    expect(parsePeriod('otra')).toBe('dia')
    expect(parsePeriod(null)).toBe('dia')
  })
})

describe('navigationDirection', () => {
  const summary = (day: string): Route => ({ period: 'dia', day, view: 'resumen' })
  const topic = (day: string): Route => ({ period: 'dia', day, view: 'tema', topicId: 'feat/tiendas' })
  const daily = (day: string): Route => ({ period: 'dia', day, view: 'daily' })
  const window = (day: string): Route => ({ period: 'ventana', day, view: 'resumen' })

  it('moves forward to a later day', () => {
    expect(navigationDirection(summary('2026-12-10'), summary('2026-12-11'))).toBe('adelante')
  })

  it('moves back to an earlier day', () => {
    expect(navigationDirection(summary('2026-12-11'), summary('2026-12-10'))).toBe('atras')
  })

  it('moves forward when entering a topic or the daily mode', () => {
    expect(navigationDirection(summary('2026-12-11'), topic('2026-12-11'))).toBe('adelante')
    expect(navigationDirection(summary('2026-12-11'), daily('2026-12-11'))).toBe('adelante')
  })

  it('moves back when returning to the summary', () => {
    expect(navigationDirection(topic('2026-12-11'), summary('2026-12-11'))).toBe('atras')
    expect(navigationDirection(daily('2026-12-11'), summary('2026-12-11'))).toBe('atras')
  })

  it('changes view when the period changes', () => {
    expect(navigationDirection(summary('2026-12-11'), window('2026-12-14'))).toBe('cambio')
    expect(navigationDirection(window('2026-12-14'), topic('2026-12-11'))).toBe('cambio')
  })

  it('changes view between a topic and the daily mode of the same day', () => {
    expect(navigationDirection(topic('2026-12-11'), daily('2026-12-11'))).toBe('cambio')
  })

  it('changes view between pending and a day', () => {
    const pending: Route = { period: 'pendientes', day: '2026-12-11', view: 'resumen' }
    expect(navigationDirection(pending, summary('2026-12-11'))).toBe('cambio')
    expect(navigationDirection(summary('2026-12-11'), pending)).toBe('cambio')
  })

  it('moves forward between windows', () => {
    expect(navigationDirection(window('2026-12-11'), window('2026-12-14'))).toBe('adelante')
  })
})

describe('returnsToSummary', () => {
  const summary: Route = { period: 'dia', day: '2026-12-11', view: 'resumen' }
  const topic: Route = { period: 'dia', day: '2026-12-11', view: 'tema', topicId: 'feat/tiendas' }

  it('returns to the summary from a topic or the daily mode of the same day', () => {
    expect(returnsToSummary(topic, summary)).toBe(true)
    expect(returnsToSummary({ ...summary, view: 'daily' }, summary)).toBe(true)
  })

  it('does not return when the summary is of another day or view', () => {
    expect(returnsToSummary(topic, { ...summary, day: '2026-12-10' })).toBe(false)
    expect(returnsToSummary({ ...topic, period: 'ventana' }, summary)).toBe(false)
  })

  it('does not return when leaving or staying in summaries', () => {
    expect(returnsToSummary(summary, topic)).toBe(false)
    expect(returnsToSummary({ ...summary, day: '2026-12-10' }, summary)).toBe(false)
  })
})

describe('week routes', () => {
  const idle = (day: string) =>
    sampleDayFile({ day, stats: { ...sampleDayFile().stats, sessions: 0 }, script: { ayer: [], hoy: [], necesito: [], source: 'rules' } })
  const days = {
    '2026-12-10': withSessions('2026-12-10', 2),
    '2026-12-11': withSessions('2026-12-11', 3),
    '2026-12-12': idle('2026-12-12'),
  }
  const windows = { '2026-12-14': sampleWindowFile(), '2026-12-11': sampleWindowFile({ day: '2026-12-11' }) }
  const week: Route = { period: 'semana', day: '2026-12-07', view: 'resumen' }

  it('parses a week hash and normalizes it to the Monday', () => {
    expect(parseHash('#/semana/2026-12-10')).toEqual(week)
    expect(parseHash('#/semana/2026-12-10/daily')).toBeNull()
  })

  it('builds the hash of a week', () => {
    expect(routeToHash(week)).toBe('#/semana/2026-12-07')
  })

  it('picks the last navigable day with work of the week', () => {
    expect(dayForWeek('2026-12-07', days)).toBe('2026-12-11')
  })

  it('falls back to the last navigable day of the week, or null', () => {
    const quiet = { '2026-12-10': idle('2026-12-10'), '2026-12-11': idle('2026-12-11') }
    expect(dayForWeek('2026-12-07', quiet)).toBe('2026-12-11')
    expect(dayForWeek('2026-12-07', {})).toBeNull()
    expect(dayForWeek('2026-11-30', days)).toBeNull()
  })

  it('lands on the week of the last day file', () => {
    expect(landingRoute('semana', '2026-12-15', days, windows)).toEqual(week)
  })

  it('switches from a day to its week', () => {
    expect(switchRoute({ period: 'dia', day: '2026-12-10', view: 'tema', topicId: 'x' }, 'semana', days, windows)).toEqual(week)
  })

  it('switches from the window of a Monday without files to the last week with data', () => {
    expect(switchRoute({ period: 'ventana', day: '2026-12-14', view: 'resumen' }, 'semana', days, windows)).toEqual(week)
  })

  it('switches from a week to a day or a window', () => {
    expect(switchRoute(week, 'dia', days, windows)).toEqual({ period: 'dia', day: '2026-12-11', view: 'resumen' })
    expect(switchRoute(week, 'ventana', days, windows)).toEqual({ period: 'ventana', day: '2026-12-14', view: 'resumen' })
  })

  it('goes forward between weeks', () => {
    expect(navigationDirection({ ...week, day: '2026-11-30' }, week)).toBe('adelante')
  })
})

describe('weekForDay', () => {
  const days = { '2026-11-25': withSessions('2026-11-25', 1), '2026-12-10': withSessions('2026-12-10', 2) }

  it('keeps the week of the day when it has files', () => {
    expect(weekForDay('2026-12-11', days)).toBe('2026-12-07')
  })

  it('goes to the nearest week with files before it', () => {
    expect(weekForDay('2026-12-03', days)).toBe('2026-11-23')
    expect(weekForDay('2026-12-14', days)).toBe('2026-12-07')
  })

  it('goes to the last week with files when none is before it', () => {
    expect(weekForDay('2026-11-10', days)).toBe('2026-12-07')
  })

  it('keeps the week of the day without any file', () => {
    expect(weekForDay('2026-12-16', {})).toBe('2026-12-14')
  })
})
