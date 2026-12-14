import { OTHER_PROJECTS_LANE, axisTicks, buildTimeline, dailyLinePct, laneRows, laneTone, showsBarLabel } from './timeline'
import { topic } from './__fixtures__/builders'

describe('buildTimeline', () => {
  const timeline = buildTimeline([topic({ start: '16:02', end: '17:25' })], '2026-12-10')

  it('spans 8 to 20 by default with the daily at 25%', () => {
    expect(timeline.startHour).toBe(8)
    expect(timeline.endHour).toBe(20)
    expect(timeline.dailyPct).toBe(25)
  })

  it('places a bar by its local time', () => {
    expect(timeline.lanes[0]?.bars[0]?.leftPct).toBeCloseTo(66.94, 1)
    expect(timeline.lanes[0]?.bars[0]?.widthPct).toBeCloseTo(11.53, 1)
  })

  it('extends the axis for early work', () => {
    expect(buildTimeline([topic({ start: '07:30', end: '08:10' })], '2026-12-10').startHour).toBe(7)
  })

  it('puts overlapping topics of the same repo on separate tracks', () => {
    const lanes = buildTimeline(
      [topic({ start: '14:16', end: '15:08', id: 'a', branch: 'feat/a' }), topic({ start: '14:18', end: '15:23', id: 'b', branch: 'feat/b' })],
      '2026-12-10',
    ).lanes
    expect(lanes).toHaveLength(1)
    expect(lanes[0]?.tracks).toBe(2)
    expect(lanes[0]?.bars.map((bar) => bar.track).sort()).toEqual([0, 1])
  })

  it('lists work lanes before one lane for every other project', () => {
    const lanes = buildTimeline(
      [
        topic({ start: '09:00', end: '10:00', id: 'x', repo: 'mio/side-project', isWork: false }),
        topic({ start: '09:30', end: '10:30', id: 'y', repo: 'otros/dashboard', isWork: false }),
        topic({ start: '16:00', end: '17:00' }),
      ],
      '2026-12-10',
    ).lanes
    expect(lanes.map((lane) => [lane.repo, lane.isWork, lane.tracks])).toEqual([
      ['acme/web-app', true, 1],
      [OTHER_PROJECTS_LANE, false, 2],
    ])
  })
})

describe('axisTicks', () => {
  it('marks every hour and the daily', () => {
    const ticks = axisTicks({ startHour: 8, endHour: 20, dailyPct: 25, lanes: [] })
    expect(ticks).toHaveLength(13)
    expect(ticks[3]).toEqual({ hour: 11, label: '11 daily', leftPct: 25, isDaily: true })
    expect(ticks.at(-1)?.leftPct).toBe(100)
  })
})

describe('laneTone', () => {
  it('cycles the work colors and greys out the rest', () => {
    expect([0, 1, 2, 3].map((index) => laneTone(index, true))).toEqual(['blue', 'violet', 'lilac', 'blue'])
    expect(laneTone(0, false)).toBe('other')
  })
})

describe('showsBarLabel', () => {
  it('hides labels on narrow bars', () => {
    expect(showsBarLabel({ topicId: 'a', label: 'x', title: 'x', leftPct: 0, widthPct: 7.9, track: 0 })).toBe(false)
    expect(showsBarLabel({ topicId: 'a', label: 'x', title: 'x', leftPct: 0, widthPct: 8, track: 0 })).toBe(true)
  })
})

describe('laneRows', () => {
  const timeline = {
    startHour: 8,
    endHour: 20,
    dailyPct: 25,
    lanes: [
      {
        repo: 'acme/web-app',
        isWork: true,
        tracks: 2,
        bars: [{ topicId: 't1', label: 'Modales', title: 'Modales 16:02–17:25', leftPct: 67, widthPct: 12, track: 1 }],
      },
      { repo: OTHER_PROJECTS_LANE, isWork: false, tracks: 1, bars: [{ topicId: 'x', label: 'Gastos', title: 'Gastos', leftPct: 10, widthPct: 3, track: 0 }] },
    ],
  }
  const [work, other] = laneRows(timeline, '2026-12-10')

  it('names a work lane by its repo and links its bars to the topic', () => {
    expect(work).toMatchObject({ key: 'acme/web-app', label: 'web-app', isWork: true, tone: 'blue', heightPx: 56 })
    expect(work?.bars[0]).toEqual({
      key: 't1:67',
      href: '#/2026-12-10/tema/t1',
      title: 'Modales 16:02–17:25',
      label: 'Modales',
      leftPct: 67,
      widthPct: 12,
      topPx: 30,
    })
  })

  it('groups the other projects without links or short labels', () => {
    expect(other).toMatchObject({ label: 'Otros proyectos', isWork: false, tone: 'other', heightPx: 30 })
    expect(other?.bars[0]).toMatchObject({ href: null, label: '' })
  })
})

describe('dailyLinePct', () => {
  it('places the daily line inside the axis and hides it outside', () => {
    expect(dailyLinePct({ startHour: 8, endHour: 20, dailyPct: 25, lanes: [] })).toBe(25)
    expect(dailyLinePct({ startHour: 12, endHour: 20, dailyPct: -12.5, lanes: [] })).toBeNull()
  })
})
