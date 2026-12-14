import { addDays, advanceCoverage, dayKeyOf, dayRange, daysToGenerate, defaultDayToShow, isWeekend, previousBusinessDay } from './days'

describe('dayKeyOf', () => {
  it('uses Argentina time, so 23:59 local stays on the same day', () => {
    expect(dayKeyOf(new Date('2026-12-11T02:59:00Z'))).toBe('2026-12-10')
  })
})

describe('dayRange', () => {
  it('spans from 00:00 to 24:00 Argentina time', () => {
    expect(dayRange('2026-12-10')).toEqual({
      start: new Date('2026-12-10T03:00:00Z'),
      end: new Date('2026-12-11T03:00:00Z'),
    })
  })
})

describe('calendar helpers', () => {
  it('adds days across month boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('knows weekends', () => {
    expect(isWeekend('2026-12-12')).toBe(true)
    expect(isWeekend('2026-12-14')).toBe(false)
  })

  it('goes back to Friday from a Monday', () => {
    expect(previousBusinessDay('2026-12-14')).toBe('2026-12-11')
  })
})

describe('daysToGenerate', () => {
  it('covers Friday and the weekend on a Monday', () => {
    expect(daysToGenerate({ today: '2026-12-14', lastCovered: '2026-12-10' })).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it('regenerates yesterday even when it is already covered', () => {
    expect(daysToGenerate({ today: '2026-12-14', lastCovered: '2026-12-13' })).toEqual(['2026-12-13'])
  })

  it('starts at the previous business day on the first run', () => {
    expect(daysToGenerate({ today: '2026-12-14', lastCovered: null })).toEqual(['2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it('generates only yesterday on a normal Tuesday', () => {
    expect(daysToGenerate({ today: '2026-12-15', lastCovered: '2026-12-14' })).toEqual(['2026-12-14'])
  })

  it('looks back at most four days when the last covered day is old', () => {
    expect(daysToGenerate({ today: '2026-12-14', lastCovered: '2026-11-20' })).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  })

  it('fills every missing day after a gap', () => {
    expect(daysToGenerate({ today: '2026-12-15', lastCovered: '2026-12-10' })).toEqual(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'])
  })
})

describe('defaultDayToShow', () => {
  it('shows the previous business day when it is available', () => {
    expect(defaultDayToShow('2026-12-14', ['2026-12-10', '2026-12-11', '2026-12-13'], ['2026-12-11'])).toBe('2026-12-11')
  })

  it('shows the previous business day when no day had work', () => {
    expect(defaultDayToShow('2026-12-14', ['2026-12-10', '2026-12-11'], [])).toBe('2026-12-11')
  })

  it('skips a holiday without work and shows the last day worked', () => {
    expect(defaultDayToShow('2026-12-15', ['2026-12-11', '2026-12-14'], ['2026-12-11'])).toBe('2026-12-11')
  })

  it('falls back to the most recent available day', () => {
    expect(defaultDayToShow('2026-12-15', ['2026-12-11'], [])).toBe('2026-12-11')
  })
})

describe('advanceCoverage', () => {
  const ok = (day: string) => ({ day, ok: true })
  const failed = (day: string) => ({ day, ok: false })

  it('moves to the last consecutive day without errors', () => {
    expect(advanceCoverage('2026-12-10', [ok('2026-12-11'), ok('2026-12-12'), failed('2026-12-13')])).toBe('2026-12-12')
  })

  it('stays put when the first day failed', () => {
    expect(advanceCoverage('2026-12-10', [failed('2026-12-11'), ok('2026-12-12')])).toBe('2026-12-10')
  })

  it('never moves back for an older day', () => {
    expect(advanceCoverage('2026-12-10', [ok('2026-12-01')])).toBe('2026-12-10')
  })

  it('does not jump over a gap', () => {
    expect(advanceCoverage('2026-12-10', [ok('2026-12-12')])).toBe('2026-12-10')
  })

  it('starts from the first day when nothing was covered', () => {
    expect(advanceCoverage(null, [ok('2026-12-11'), ok('2026-12-12')])).toBe('2026-12-12')
  })
})
