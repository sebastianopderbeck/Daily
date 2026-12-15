import { mapWithLimit } from './concurrency'

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

describe('mapWithLimit', () => {
  it('keeps the order of the results', async () => {
    expect(await mapWithLimit([30, 10, 20], 2, async (ms) => delay(ms).then(() => ms * 2))).toEqual([60, 20, 40])
  })

  it('never runs more than the limit at once', async () => {
    let inFlight = 0
    let peak = 0
    await mapWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await delay(5)
      inFlight -= 1
    })
    expect(peak).toBe(3)
  })

  it('returns nothing for nothing', async () => {
    expect(await mapWithLimit([], 3, async (value: number) => value)).toEqual([])
  })
})
