import { mergeIntervals, unionMs } from './activeTime'
import { at } from './__fixtures__/builders'

describe('unionMs', () => {
  it('counts overlapping intervals once', () => {
    expect(
      unionMs([
        { start: at('16:02'), end: at('16:40') },
        { start: at('16:30'), end: at('17:00') },
      ]),
    ).toBe(58 * 60_000)
  })

  it('adds separate intervals', () => {
    expect(
      unionMs([
        { start: at('09:00'), end: at('09:10') },
        { start: at('10:00'), end: at('10:05') },
      ]),
    ).toBe(15 * 60_000)
  })

  it('is zero without intervals', () => {
    expect(unionMs([])).toBe(0)
  })
})

describe('mergeIntervals', () => {
  it('sorts and merges touching intervals', () => {
    expect(
      mergeIntervals([
        { start: at('10:00'), end: at('10:30') },
        { start: at('09:00'), end: at('10:00') },
      ]),
    ).toEqual([{ start: at('09:00'), end: at('10:30') }])
  })
})
