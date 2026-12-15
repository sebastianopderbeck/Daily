import { formatLocalIso, formatLocalTime, fromLocalParts, localHour, localMinutesOfDay, toLocal } from './timezone'

describe('timezone', () => {
  const lateEvening = new Date('2026-12-11T02:30:00Z')

  it('shifts a date to Argentina time', () => {
    expect(toLocal(lateEvening).toISOString()).toBe('2026-12-10T23:30:00.000Z')
  })

  it('builds the instant of a local date and time', () => {
    expect(fromLocalParts(2026, 12, 10, 23, 30)).toEqual(lateEvening)
  })

  it('reads the local hour and minutes of the day', () => {
    expect(localHour(lateEvening)).toBe(23)
    expect(localMinutesOfDay(lateEvening)).toBe(23 * 60 + 30)
  })

  it('formats the local time with two digits', () => {
    expect(formatLocalTime(new Date('2026-12-10T12:05:00Z'))).toBe('09:05')
  })

  it('writes an instant with the Argentina offset', () => {
    expect(formatLocalIso(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-10T00:00:00-03:00')
    expect(formatLocalIso(new Date('2026-12-14T13:59:59Z'))).toBe('2026-12-14T10:59:59-03:00')
  })
})
