import { aggregateTopics, weekTopicsTable, type WeekTopic } from './weekTopics'
import { at, mondayItem, pr, sampleDayFile, topicOn } from './__fixtures__/builders'

const monday = sampleDayFile({ day: '2026-12-07', topics: [topicOn('2026-12-07', '09:00', '11:00', { prompts: 3, name: 'Modales' })] })
const thursday = sampleDayFile({
  day: '2026-12-10',
  topics: [topicOn('2026-12-10', '14:00', '15:00', { prompts: 5, name: 'Modales con la design-kit' })],
})

const weekTopic = (index: number, minutes: number): WeekTopic => {
  const start = at('09:00', '2026-12-07')
  const end = new Date(start.getTime() + minutes * 60_000)
  return {
    id: `acme-web-app--feat-${index}`,
    repo: 'acme/web-app',
    branch: `feat/${index}`,
    name: `Tema ${index}`,
    isWork: true,
    days: ['2026-12-07'],
    lastDay: '2026-12-07',
    intervals: [{ start, end }],
    activeMs: minutes * 60_000,
    prompts: 1,
  }
}

const sixTopics: WeekTopic[] = [120, 100, 80, 60, 45, 30].map((minutes, index) => weekTopic(index, minutes))

describe('aggregateTopics', () => {
  it('joins the same topic across days', () => {
    const [joined] = aggregateTopics([monday, thursday], false)
    expect(joined).toMatchObject({
      id: 'acme-web-app--feat-x',
      days: ['2026-12-07', '2026-12-10'],
      lastDay: '2026-12-10',
      prompts: 8,
      name: 'Modales con la design-kit',
    })
    expect(joined?.activeMs).toBe(3 * 3_600_000)
  })

  it('leaves other repos out unless asked', () => {
    const other = sampleDayFile({ day: '2026-12-08', topics: [topicOn('2026-12-08', '09:00', '10:00', { id: 'otro--main', isWork: false })] })
    expect(aggregateTopics([other], false)).toEqual([])
    expect(aggregateTopics([other], true).map((joined) => joined.id)).toEqual(['otro--main'])
  })

  it('orders the topics from the longest to the shortest', () => {
    const short = sampleDayFile({ day: '2026-12-08', topics: [topicOn('2026-12-08', '09:00', '09:30', { id: 'corto' })] })
    expect(aggregateTopics([short, monday], false).map((joined) => joined.id)).toEqual(['acme-web-app--feat-x', 'corto'])
  })
})

describe('weekTopicsTable', () => {
  it('shows the five longest topics and sums the rest', () => {
    const table = weekTopicsTable({ topics: sixTopics, weekStart: '2026-12-07', prs: [], mondayItems: [] })
    expect(table.rows).toHaveLength(5)
    expect(table.rest).toBe('+ 1 tema más · 30 m')
  })

  it('has no rest when everything fits', () => {
    expect(weekTopicsTable({ topics: sixTopics.slice(0, 5), weekStart: '2026-12-07', prs: [], mondayItems: [] }).rest).toBeNull()
  })

  it('marks the days, the PR and the Monday item of each topic', () => {
    const [row] = weekTopicsTable({
      topics: aggregateTopics([monday, thursday], false),
      weekStart: '2026-12-07',
      prs: [pr({ state: 'MERGED', mergedAt: at('12:00', '2026-12-11'), mondayItemId: '7' })],
      mondayItems: [mondayItem({ id: '7', status: 'Por Testear' })],
    }).rows
    expect(row?.days.filter((day) => day.active).map((day) => day.id)).toEqual(['lun', 'jue'])
    expect(row?.days).toHaveLength(7)
    expect(row?.days.map((day) => day.label)).toEqual(['lunes 7', 'martes 8', 'miércoles 9', 'jueves 10', 'viernes 11', 'sábado 12', 'domingo 13'])
    expect(row?.time).toBe('3 h')
    expect(row?.repoName).toBe('web-app')
    expect(row?.prs).toEqual([expect.objectContaining({ label: '#2214 mergeado', variant: 'merged' })])
    expect(row?.monday).toMatchObject({ kind: 'item', label: 'Por Testear' })
    expect(row?.href).toBe('#/2026-12-10/tema/acme-web-app--feat-x')
  })
})
