import { percentagesOf } from './percentages'

describe('percentagesOf', () => {
  it('rounds the shares so they add up to 100', () => {
    expect(percentagesOf([59.5, 21.5, 19])).toEqual([60, 21, 19])
    expect(percentagesOf([1, 1, 1])).toEqual([34, 33, 33])
    expect(percentagesOf([2, 1])).toEqual([67, 33])
  })

  it('gives the missing points to the largest remainders', () => {
    expect(percentagesOf([10, 30, 60.4])).toEqual([10, 30, 60])
    expect(percentagesOf([1, 2, 4])).toEqual([14, 29, 57])
  })

  it('keeps exact shares', () => {
    expect(percentagesOf([3, 1])).toEqual([75, 25])
    expect(percentagesOf([0, 5])).toEqual([0, 100])
  })

  it('is all zeros without any amount', () => {
    expect(percentagesOf([0, 0, 0])).toEqual([0, 0, 0])
    expect(percentagesOf([])).toEqual([])
  })
})
