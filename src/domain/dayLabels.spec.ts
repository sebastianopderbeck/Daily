import { compactDayLabel, fullDayLabel, longDayLabel, shortDayLabel, weekdayLabel } from './dayLabels'

describe('dayLabels', () => {
  it('names the day in Spanish', () => {
    expect(longDayLabel('2026-12-10')).toBe('jueves 10')
    expect(shortDayLabel('2026-12-10')).toBe('Jue 10 dic')
    expect(fullDayLabel('2026-12-14')).toBe('lunes 14 de diciembre')
  })
})

describe('weekdayLabel', () => {
  it('names only the weekday', () => {
    expect(weekdayLabel('2026-12-11')).toBe('viernes')
  })

  it('names a day compactly', () => {
    expect(compactDayLabel('2026-12-10')).toBe('Jue 10')
    expect(compactDayLabel('2026-12-14')).toBe('Lun 14')
  })
})
