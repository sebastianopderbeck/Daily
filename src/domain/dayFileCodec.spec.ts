import { decodeDayFile, encodeDayFile } from './dayFileCodec'
import { sampleDayFile } from './__fixtures__/builders'

describe('dayFileCodec', () => {
  const sample = sampleDayFile()
  const decoded = decodeDayFile(encodeDayFile(sample))

  it('restores dates', () => {
    expect(decoded.topics[0]?.start).toEqual(sample.topics[0]?.start)
    expect(decoded.topics[0]?.commits[0]?.at).toEqual(sample.topics[0]?.commits[0]?.at)
    expect(decoded.pullRequests.open[0]?.createdAt).toEqual(sample.pullRequests.open[0]?.createdAt)
    expect(decoded.stats.first).toEqual(sample.stats.first)
  })

  it('keeps nulls and plain strings', () => {
    expect(decoded.pullRequests.open[0]?.mergedAt).toBeNull()
    expect(decoded.generatedAt).toBe(sample.generatedAt)
  })
})
