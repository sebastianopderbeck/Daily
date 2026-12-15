import { weekOutcome } from './weekOutcome'
import { aggregateTopics } from './weekTopics'
import { pr, sampleDayFile, topicOn } from './__fixtures__/builders'

const day = '2026-12-08'

const topicsOf = (...topics: ReturnType<typeof topicOn>[]) => aggregateTopics([sampleDayFile({ day, topics })], false)

const summary = (rows: ReturnType<typeof weekOutcome>): string[] => rows.map((row) => `${row.label} ${row.time} ${row.pctLabel}`)

describe('weekOutcome', () => {
  it('splits the time into merged, still open and without a PR', () => {
    const topics = topicsOf(
      topicOn(day, '09:00', '11:00', { id: 'a', branch: 'feat/a', name: 'A' }),
      topicOn(day, '12:00', '13:00', { id: 'b', branch: 'feat/b', name: 'B' }),
      topicOn(day, '14:00', '15:00', { id: 'c', branch: 'main', name: 'C' }),
    )
    const prs = [pr({ branch: 'feat/a', state: 'MERGED' }), pr({ branch: 'feat/b', state: 'OPEN' })]
    expect(summary(weekOutcome(topics, prs))).toEqual(['Mergeado 2 h 50 %', 'Sigue abierto 1 h 25 %', 'Sin PR 1 h 25 %'])
  })

  it('rounds the shares so they add up to 100', () => {
    const topics = topicsOf(
      topicOn(day, '09:00', '10:00', { id: 'a', branch: 'feat/a', name: 'A' }),
      topicOn(day, '10:00', '11:00', { id: 'b', branch: 'feat/b', name: 'B' }),
      topicOn(day, '11:00', '12:00', { id: 'c', branch: 'main', name: 'C' }),
    )
    const prs = [pr({ branch: 'feat/a', state: 'MERGED' }), pr({ branch: 'feat/b', state: 'OPEN' })]
    expect(summary(weekOutcome(topics, prs))).toEqual(['Mergeado 1 h 34 %', 'Sigue abierto 1 h 33 %', 'Sin PR 1 h 33 %'])
  })

  it('puts a topic whose PR was closed without merging under no PR', () => {
    const topics = topicsOf(topicOn(day, '09:00', '10:00', { branch: 'feat/a' }))
    const rows = weekOutcome(topics, [pr({ branch: 'feat/a', state: 'CLOSED' })])
    expect(rows.map((row) => row.id)).toEqual(['mergeado', 'abierto', 'sin-pr'])
    expect(rows[2]?.pct).toBe(100)
  })

  it('returns no rows when there is no time', () => {
    expect(weekOutcome([], [])).toEqual([])
  })

  it('keeps the three rows when only one category has time', () => {
    const rows = weekOutcome(topicsOf(topicOn(day, '09:00', '10:00', { branch: 'main' })), [])
    expect(summary(rows)).toEqual(['Mergeado 0 m 0 %', 'Sigue abierto 0 m 0 %', 'Sin PR 1 h 100 %'])
  })
})
