import { duetPublicationAt, sessionsFileName, textFileName, weekFileName } from './duetPublication'
import { DEFAULT_SCHEDULE } from './schedule'
import { at } from './__fixtures__/builders'

const MONDAY = '2026-12-14'
const FRIDAY = '2026-12-18'

const publicationAt = (time: string, day: string, scheduled = true, weekClose: string | null = '18:00') =>
  duetPublicationAt({ schedule: DEFAULT_SCHEDULE, weekClose, now: at(time, day), scheduled })

describe('duetPublicationAt', () => {
  it('publishes the window 25 minutes before the daily', () => {
    expect(publicationAt('10:35', MONDAY)).toEqual({ kind: 'ventana', day: MONDAY })
    expect(publicationAt('10:35', FRIDAY)).toEqual({ kind: 'ventana', day: FRIDAY })
  })

  it('publishes the week 25 minutes before the Friday close', () => {
    expect(publicationAt('17:35', FRIDAY)).toEqual({ kind: 'semana', week: MONDAY })
  })

  it('does nothing when the agent wakes up too late or on a day without a daily', () => {
    expect(publicationAt('10:49', MONDAY)).toEqual({ kind: 'ventana', day: MONDAY })
    expect(publicationAt('10:50', MONDAY)).toBeNull()
    expect(publicationAt('17:50', FRIDAY)).toBeNull()
    expect(publicationAt('10:35', '2026-12-19')).toBeNull()
  })

  it('without a week close it never publishes the week', () => {
    expect(publicationAt('17:35', FRIDAY, true, null)).toBeNull()
  })

  it('by hand publishes at any time', () => {
    expect(publicationAt('09:00', MONDAY, false)).toEqual({ kind: 'ventana', day: MONDAY })
    expect(publicationAt('15:00', MONDAY, false)).toEqual({ kind: 'ventana', day: '2026-12-15' })
    expect(publicationAt('19:00', FRIDAY, false)).toEqual({ kind: 'semana', week: MONDAY })
  })
})

describe('file names', () => {
  it('carry the day', () => {
    expect([sessionsFileName(MONDAY), textFileName(MONDAY), weekFileName(MONDAY)]).toEqual([
      'daily-sesiones-2026-12-14.json',
      'daily-texto-2026-12-14.json',
      'daily-semana-2026-12-14.json',
    ])
  })
})
