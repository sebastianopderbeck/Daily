import type { DayKey, Timeline, Topic } from './types'
import type { StoryMark } from './storyMarks'
import { dayRange } from './days'
import {
  OTHER_PROJECTS_LANE,
  axisTicks,
  buildStrips,
  buildTimeline,
  dailyLinePct,
  hintTitle,
  laneRows,
  showsBarLabel,
  stripCharts,
  stripLegend,
  visibleStrips,
} from './timeline'
import { at, topic } from './__fixtures__/builders'

const fullDay = { bounds: dayRange('2026-12-10'), dailyMinutes: 660 }

const mark = (tone: StoryMark['tone'], legend: string, storyName: string | null = null): StoryMark => ({
  tone,
  legend,
  storyName,
  detail: storyName ? `Story: ${storyName} · ${legend}` : legend,
})

const review = mark('review', 'Code Review', 'Modales que faltaban')
const progress = mark('progress', 'En Desarrollo', 'Configuración de tiendas')

const onDay = (base: Topic, day: DayKey, from: string, to: string): Topic => ({
  ...base,
  start: at(from, day),
  end: at(to, day),
  intervals: [{ start: at(from, day), end: at(to, day) }],
})

describe('buildTimeline', () => {
  const timeline = buildTimeline([topic({ start: '16:02', end: '17:25' })], '2026-12-10', fullDay)

  it('spans 8 to 20 by default with the daily at 25%', () => {
    expect(timeline.startHour).toBe(8)
    expect(timeline.endHour).toBe(20)
    expect(dailyLinePct(timeline)).toBe(25)
  })

  it('places a bar by its local time', () => {
    expect(timeline.lanes[0]?.bars[0]?.leftPct).toBeCloseTo(66.94, 1)
    expect(timeline.lanes[0]?.bars[0]?.widthPct).toBeCloseTo(11.53, 1)
  })

  it('extends the axis for early work', () => {
    expect(buildTimeline([topic({ start: '07:30', end: '08:10' })], '2026-12-10', fullDay).startHour).toBe(7)
  })

  it('clips a strip that starts at a late daily', () => {
    const late = buildTimeline([topic({ start: '21:30', end: '22:40' })], '2026-12-10', {
      bounds: { start: at('21:00'), end: dayRange('2026-12-10').end },
      dailyMinutes: 1260,
    })
    expect([late.startHour, late.endHour]).toEqual([21, 23])
    expect(late.lanes[0]?.bars[0]?.leftPct).toBeGreaterThanOrEqual(0)
    expect(dailyLinePct(late)).toBe(0)
  })

  it('clips a strip that ends at an early daily', () => {
    const early = buildTimeline([topic({ start: '06:00', end: '08:30' })], '2026-12-10', {
      bounds: { start: dayRange('2026-12-10').start, end: at('07:30') },
      dailyMinutes: 450,
    })
    expect([early.startHour, early.endHour]).toEqual([6, 8])
    expect(early.lanes[0]?.bars[0]?.title).toBe('Tema · 06:00–07:30')
    expect(early.lanes[0]?.bars[0]?.time).toBe('06:00–07:30 · 1 h 30 m')
  })

  it('keeps the real end and length of a session shorter than the narrowest bar', () => {
    const short = buildTimeline([topic({ start: '10:00', end: '10:02' })], '2026-12-10', fullDay)
    const fiveMinutes = buildTimeline([topic({ start: '10:00', end: '10:05' })], '2026-12-10', fullDay)
    expect(short.lanes[0]?.bars[0]?.time).toBe('10:00–10:02 · 2 m')
    expect(short.lanes[0]?.bars[0]?.widthPct).toBe(fiveMinutes.lanes[0]?.bars[0]?.widthPct)
  })

  it('shows a single time for a session that starts and ends in the same minute', () => {
    const start = at('10:40')
    const blink = topic({ start: '10:40', end: '10:41', intervals: [{ start, end: new Date(start.getTime() + 20_000) }] })
    const timeline = buildTimeline([blink], '2026-12-10', fullDay)
    expect(timeline.lanes[0]?.bars[0]?.time).toBe('10:40 · menos de 1 m')
  })

  it('ends the session time at the end of the strip', () => {
    const late = buildTimeline([topic({ start: '10:30', end: '12:00' })], '2026-12-10', {
      bounds: { start: dayRange('2026-12-10').start, end: at('11:00') },
      dailyMinutes: 660,
    })
    expect(late.lanes[0]?.bars[0]?.time).toBe('10:30–11:00 · 30 m')
  })

  it('stretches the axis to show a daily outside 8 to 20', () => {
    const early = buildTimeline([topic({ start: '16:02', end: '17:25' })], '2026-12-10', { ...fullDay, dailyMinutes: 450 })
    const late = buildTimeline([topic({ start: '16:02', end: '17:25' })], '2026-12-10', { ...fullDay, dailyMinutes: 1260 })
    expect(early.startHour).toBe(7)
    expect(dailyLinePct(early)).not.toBeNull()
    expect(late.endHour).toBe(21)
    expect(dailyLinePct(late)).not.toBeNull()
  })

  it('shows the daily mark on the first and last strip of a window with an early or late daily', () => {
    const work = topic({ start: '16:02', end: '17:25' })
    const startsAtEarlyDaily = buildTimeline([work], '2026-12-10', { bounds: { start: at('07:30'), end: dayRange('2026-12-10').end }, dailyMinutes: 450 })
    const endsAtLateDaily = buildTimeline([work], '2026-12-10', { bounds: { start: dayRange('2026-12-10').start, end: at('21:00') }, dailyMinutes: 1260 })
    expect(dailyLinePct(startsAtEarlyDaily)).not.toBeNull()
    expect(dailyLinePct(endsAtLateDaily)).not.toBeNull()
  })

  it('does not mark a daily that is not on the hour', () => {
    const half = buildTimeline([topic({ start: '16:02', end: '17:25' })], '2026-12-10', { ...fullDay, dailyMinutes: 570 })
    expect(axisTicks(half).some((tick) => tick.isDaily)).toBe(false)
    expect(dailyLinePct(half)).toBeCloseTo(12.5, 5)
  })

  it('has no daily line on a day without daily', () => {
    expect(dailyLinePct(buildTimeline([], '2026-12-12', { bounds: dayRange('2026-12-12'), dailyMinutes: null }))).toBeNull()
  })

  it('puts overlapping topics of the same repo on separate tracks', () => {
    const lanes = buildTimeline(
      [topic({ start: '14:16', end: '15:08', id: 'a', branch: 'feat/a' }), topic({ start: '14:18', end: '15:23', id: 'b', branch: 'feat/b' })],
      '2026-12-10',
      fullDay,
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
      fullDay,
    ).lanes
    expect(lanes.map((lane) => [lane.repo, lane.isWork, lane.tracks])).toEqual([
      ['acme/web-app', true, 1],
      [OTHER_PROJECTS_LANE, false, 2],
    ])
  })
})

describe('buildStrips', () => {
  const range = { start: at('11:00', '2026-12-10'), end: at('11:00', '2026-12-14') }
  const thursday = onDay(topic({ start: '16:00', end: '17:00', id: 'j' }), '2026-12-10', '16:00', '17:00')
  const monday = onDay(topic({ start: '09:00', end: '10:00', id: 'l', repo: 'acme/api' }), '2026-12-14', '09:00', '10:00')
  const saturday = onDay(topic({ start: '12:00', end: '13:00', id: 's', repo: 'mio/side-project', isWork: false }), '2026-12-12', '12:00', '13:00')
  const strips = buildStrips([thursday, saturday, monday], range, () => 660)

  it('builds one strip per day with activity inside the range', () => {
    expect(strips.map((strip) => strip.day)).toEqual(['2026-12-10', '2026-12-12', '2026-12-14'])
    expect(strips[0]?.timeline.startHour).toBe(11)
    expect(strips.at(-1)?.timeline.endHour).toBe(11)
  })

  it('shows the strips whose shown timeline has lanes', () => {
    expect(visibleStrips(strips, false).map((strip) => strip.day)).toEqual(['2026-12-10', '2026-12-14'])
    expect(visibleStrips(strips, true).map((strip) => strip.day)).toEqual(['2026-12-10', '2026-12-12', '2026-12-14'])
  })

  it('joins the states of every strip in the legend', () => {
    const charts = stripCharts(
      strips,
      false,
      'ventana',
      '2026-12-14',
      new Map([
        ['j', progress],
        ['l', progress],
      ]),
    )
    expect(stripLegend(charts)).toEqual([{ key: 'progress:En Desarrollo', label: 'En Desarrollo', tone: 'progress' }])
  })

  it('labels each chart by its day when there are several', () => {
    const charts = stripCharts(strips, false, 'ventana', '2026-12-14', new Map())
    expect(charts.map((chart) => [chart.key, chart.label])).toEqual([
      ['2026-12-10', 'Jue 10 dic'],
      ['2026-12-14', 'Lun 14 dic'],
    ])
    expect(charts[0]?.dailyPct).toBe(0)
  })

  it('leaves a single chart unlabeled', () => {
    expect(stripCharts(strips.slice(0, 1), false, 'ventana', '2026-12-14', new Map())[0]?.label).toBeNull()
  })
})

describe('axisTicks', () => {
  it('marks every hour and the daily', () => {
    const ticks = axisTicks({ startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [] })
    expect(ticks).toHaveLength(13)
    expect(ticks[3]).toEqual({ hour: 11, label: '11 daily', leftPct: 25, isDaily: true })
    expect(ticks.at(-1)?.leftPct).toBe(100)
  })
})

describe('showsBarLabel', () => {
  it('hides labels on narrow bars', () => {
    expect(showsBarLabel({ topicId: 'a', label: 'x', title: 'x', time: '', leftPct: 0, widthPct: 7.9, track: 0 })).toBe(false)
    expect(showsBarLabel({ topicId: 'a', label: 'x', title: 'x', time: '', leftPct: 0, widthPct: 8, track: 0 })).toBe(true)
  })
})

describe('laneRows', () => {
  const timeline = {
    startHour: 8,
    endHour: 20,
    dailyMinutes: 660,
    lanes: [
      {
        repo: 'acme/web-app',
        isWork: true,
        tracks: 2,
        bars: [{ topicId: 't1', label: 'Modales', title: 'Modales 16:02–17:25', time: '16:02–17:25 · 1 h 23 m', leftPct: 67, widthPct: 12, track: 1 }],
      },
      {
        repo: OTHER_PROJECTS_LANE,
        isWork: false,
        tracks: 1,
        bars: [{ topicId: 'x', label: 'Gastos', title: 'Gastos', time: '09:12–09:30 · 18 m', leftPct: 10, widthPct: 3, track: 0 }],
      },
    ],
  }
  const [work, other] = laneRows(timeline, 'dia', '2026-12-10', new Map([['t1', review]]))

  it('paints a work bar with the state of its story', () => {
    expect(work).toMatchObject({ key: 'acme/web-app', label: 'web-app', isWork: true, heightPx: 56 })
    expect(work?.bars[0]).toEqual({
      key: 't1:67',
      href: '#/2026-12-10/tema/t1',
      title: 'Modales · 16:02–17:25 · 1 h 23 m\nStory: Modales que faltaban · Code Review',
      hint: { name: 'Modales', time: '16:02–17:25 · 1 h 23 m', detail: 'Story: Modales que faltaban · Code Review' },
      label: 'Modales que faltaban',
      leftPct: 67,
      widthPct: 12,
      topPx: 30,
      tone: 'review',
      legend: 'Code Review',
    })
  })

  it('keeps the topic name on a bar without a story', () => {
    const [lane] = laneRows(timeline, 'dia', '2026-12-10', new Map([['t1', mark('sin-pr', 'Sin PR')]]))
    expect(lane?.bars[0]).toMatchObject({
      label: 'Modales',
      title: 'Modales · 16:02–17:25 · 1 h 23 m\nSin PR',
      hint: { name: 'Modales', time: '16:02–17:25 · 1 h 23 m', detail: 'Sin PR' },
      tone: 'sin-pr',
      legend: 'Sin PR',
    })
  })

  it('shows a bar without a mark as without state', () => {
    const [lane] = laneRows(timeline, 'dia', '2026-12-10', new Map())
    expect(lane?.bars[0]).toMatchObject({ label: 'Modales', hint: { detail: 'Story sin datos en Monday' }, tone: 'neutral', legend: 'Sin estado' })
  })

  it('links the bars of a window to the window topic', () => {
    expect(laneRows(timeline, 'ventana', '2026-12-14', new Map())[0]?.bars[0]?.href).toBe('#/ventana/2026-12-14/tema/t1')
  })

  it('keeps the other projects grey and out of the legend', () => {
    expect(other).toMatchObject({ label: 'Otros proyectos', isWork: false, heightPx: 30 })
    expect(other?.bars[0]).toMatchObject({
      href: null,
      label: '',
      title: 'Gastos · 09:12–09:30 · 18 m',
      hint: { name: 'Gastos', time: '09:12–09:30 · 18 m', detail: null },
      tone: 'other',
      legend: null,
    })
  })
})

describe('hintTitle', () => {
  it('puts the name and the time on the first line and the detail below', () => {
    expect(hintTitle({ name: 'Modales', time: '16:02–17:25 · 1 h 23 m', detail: 'Sin PR' })).toBe('Modales · 16:02–17:25 · 1 h 23 m\nSin PR')
  })

  it('leaves out what a bar does not have', () => {
    expect(hintTitle({ name: 'Gastos', time: '', detail: null })).toBe('Gastos')
  })
})

describe('stripLegend', () => {
  const bar = (topicId: string, leftPct: number) => ({ topicId, label: topicId, title: topicId, time: '', leftPct, widthPct: 5, track: 0 })
  const timeline: Timeline = {
    startHour: 8,
    endHour: 20,
    dailyMinutes: 660,
    lanes: [
      { repo: 'acme/web-app', isWork: true, tracks: 1, bars: [bar('a', 0), bar('b', 10), bar('c', 20), bar('d', 30), bar('e', 40), bar('f', 50)] },
      { repo: OTHER_PROJECTS_LANE, isWork: false, tracks: 1, bars: [bar('x', 60)] },
    ],
  }
  const marks = new Map([
    ['a', mark('sin-pr', 'Sin PR')],
    ['b', review],
    ['c', mark('neutral', 'Sin estado')],
    ['d', mark('neutral', 'En Espera de Producto')],
    ['e', progress],
    ['f', review],
  ])

  it('lists once the states shown, in order', () => {
    const charts = stripCharts([{ day: '2026-12-10', timeline, timelineAll: timeline }], true, 'dia', '2026-12-10', marks)
    expect(stripLegend(charts).map((entry) => entry.label)).toEqual(['En Desarrollo', 'Code Review', 'En Espera de Producto', 'Sin estado', 'Sin PR'])
  })
})

describe('dailyLinePct', () => {
  it('places the daily line inside the axis and hides it outside', () => {
    expect(dailyLinePct({ startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [] })).toBe(25)
    expect(dailyLinePct({ startHour: 12, endHour: 20, dailyMinutes: 660, lanes: [] })).toBeNull()
  })
})
