import { dayRange } from './days'
import { decodeDayFile, encodeDayFile, reviveDates } from './dayFileCodec'
import { at, sampleDayFile, sampleWindowFile } from './__fixtures__/builders'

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

  it('reads a file saved before the linked stories', () => {
    const { linkedItems: _linkedItems, linkedError: _linkedError, ...monday } = sample.monday
    const old = decodeDayFile(JSON.stringify({ ...sample, monday }))
    expect(old.monday.linkedItems).toEqual([])
    expect(old.monday.linkedError).toBeNull()
  })

  it('reads a file saved before periods', () => {
    const { kind: _kind, range: _range, dailyAt: _dailyAt, strips: _strips, ...rest } = sample
    const legacyTimeline = { startHour: 8, endHour: 20, dailyPct: 25, lanes: [] }
    const old = decodeDayFile(JSON.stringify({ ...rest, timeline: legacyTimeline, timelineAll: legacyTimeline }))
    expect(old.kind).toBe('dia')
    expect(old.range).toEqual(dayRange('2026-12-10'))
    expect(old.dailyAt).toBeNull()
    expect(old.strips).toEqual([
      {
        day: '2026-12-10',
        timeline: { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [] },
        timelineAll: { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [] },
      },
    ])
    expect(old).not.toHaveProperty('timeline')
  })

  it('keeps the legacy timeline of a day for the old page', () => {
    const stored = JSON.parse(encodeDayFile(sample)) as Record<string, unknown>
    expect(stored.timeline).toEqual(JSON.parse(JSON.stringify(sample.strips[0]?.timeline)))
    expect(stored.timelineAll).toEqual(JSON.parse(JSON.stringify(sample.strips[0]?.timelineAll)))
    expect(JSON.parse(encodeDayFile(sampleWindowFile()))).not.toHaveProperty('timeline')
  })

  it('reads the session time of a bar saved before it was stored', () => {
    const bar = { topicId: 't1', label: 'Modales', title: 'Modales · 16:02–17:25', leftPct: 67, widthPct: 12, track: 0 }
    const timeline = { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [{ repo: 'acme/web-app', isWork: true, tracks: 1, bars: [bar] }] }
    const old = decodeDayFile(JSON.stringify({ ...sample, strips: [{ day: '2026-12-10', timeline, timelineAll: timeline }] }))
    expect(old.strips[0]?.timeline.lanes[0]?.bars[0]?.time).toBe('16:02–17:25')
    expect(old.strips[0]?.timelineAll.lanes[0]?.bars[0]?.time).toBe('16:02–17:25')
  })

  it('reads the session time of a bar in a file saved before periods', () => {
    const { kind: _kind, range: _range, dailyAt: _dailyAt, strips: _strips, ...rest } = sample
    const bar = { topicId: 't1', label: 'Gastos', title: 'Gastos · 09:12–09:30', leftPct: 10, widthPct: 3, track: 0 }
    const legacyTimeline = { startHour: 8, endHour: 20, dailyPct: 25, lanes: [{ repo: 'otros', isWork: false, tracks: 1, bars: [bar] }] }
    const old = decodeDayFile(JSON.stringify({ ...rest, timeline: legacyTimeline, timelineAll: legacyTimeline }))
    expect(old.strips[0]?.timeline.lanes[0]?.bars[0]?.time).toBe('09:12–09:30')
  })

  it('keeps the session time of a bar that has one', () => {
    const window = sampleWindowFile()
    const time = window.strips[0]?.timeline.lanes[0]?.bars[0]?.time
    expect(time).toMatch(/ · /)
    expect(decodeDayFile(encodeDayFile(window)).strips[0]?.timeline.lanes[0]?.bars[0]?.time).toBe(time)
  })

  it('round-trips a window file', () => {
    const window = decodeDayFile(encodeDayFile(sampleWindowFile()))
    expect(window.kind).toBe('ventana')
    expect(window.range).toEqual({ start: at('11:00', '2026-12-11'), end: at('11:00', '2026-12-14') })
    expect(window.dailyAt).toEqual(at('11:00', '2026-12-14'))
    expect(decodeDayFile(encodeDayFile(sampleWindowFile()))).not.toHaveProperty('timeline')
  })
})

describe('reviveDates takenAt', () => {
  it('turns takenAt into a Date', () => {
    expect(reviveDates('takenAt', '2026-12-11T21:00:00.000Z')).toEqual(new Date('2026-12-11T21:00:00.000Z'))
  })
})
