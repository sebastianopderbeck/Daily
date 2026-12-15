import { topicRows } from './topicRows'
import { at, mondayItem, pr, sampleDayFile, sampleWindowFile, topic } from './__fixtures__/builders'

const file = sampleDayFile({
  topics: [
    topic({ start: '16:02', end: '17:25', id: 'a', name: 'Modales', branch: 'feat/x' }),
    topic({ start: '15:13', end: '16:46', id: 'b', name: 'Tiendas', repo: 'acme/shop-connector', branch: 'master' }),
    topic({ start: '10:00', end: '11:00', id: 'c', name: 'Gastos', repo: 'mio/side-project', branch: 'main', isWork: false }),
    topic({ start: '12:00', end: '12:30', id: 'd', name: 'Chat', branch: 'fix/chat' }),
  ],
  pullRequests: {
    open: [pr({ number: 2214, branch: 'feat/x', mondayItemId: '1' }), pr({ number: 2212, branch: 'fix/chat' })],
    mergedToday: [],
    fetchedAt: '',
    error: null,
  },
  monday: {
    items: [mondayItem({ id: '1', status: 'En review' })],
    linkedItems: [],
    linkedError: null,
    boardUrl: null,
    inProgressLabel: 'En Desarrollo',
    fetchedAt: '',
    error: null,
  },
})

describe('topicRows', () => {
  const rows = topicRows(file, false)

  it('hides the other projects unless asked', () => {
    expect(rows.map((row) => row.name)).toEqual(['Modales', 'Tiendas', 'Chat'])
    expect(topicRows(file, true)).toHaveLength(4)
  })

  it('shows repo, branch and local times', () => {
    expect(rows[0]).toMatchObject({ repoName: 'web-app', branch: 'feat/x', timeRange: '16:02–17:25', prompts: 3 })
  })

  it('labels each pull request with its state', () => {
    expect(rows[0]?.prs.map(({ label, variant }) => [label, variant])).toEqual([['#2214 review', 'review']])
  })

  it('resolves the Monday column', () => {
    expect(rows[0]?.monday).toEqual({ kind: 'item', label: 'En review', variant: 'review', url: 'https://x.monday.com/boards/1/pulses/1' })
    expect(rows[1]?.monday).toEqual({ kind: 'none' })
    expect(rows[2]?.monday).toEqual({ kind: 'missing' })
  })
})

describe('topicRows with linked stories', () => {
  it('resolves the Monday column with a linked story', () => {
    const linked = mondayItem({ id: '77', status: 'Code Review', url: 'https://x.monday.com/boards/1/pulses/77' })
    const withLinked = sampleDayFile({
      pullRequests: { open: [pr({ mondayItemId: '77' })], mergedToday: [], fetchedAt: '', error: null },
      monday: { ...sampleDayFile().monday, linkedItems: [linked] },
    })
    expect(topicRows(withLinked, false)[0]?.monday).toEqual({ kind: 'item', label: 'Code Review', variant: 'review', url: linked.url })
  })

  it('leaves the Monday column empty for a story Monday did not return', () => {
    const unknown = sampleDayFile({ pullRequests: { open: [pr({ mondayItemId: '99' })], mergedToday: [], fetchedAt: '', error: null } })
    expect(topicRows(unknown, false)[0]?.monday).toEqual({ kind: 'none' })
  })
})

describe('topicRows of a window', () => {
  it('names the days of a topic that spans the weekend', () => {
    const long = { ...topic({ start: '16:02', end: '10:40', id: 'l', name: 'Largo' }), start: at('16:02', '2026-12-10'), end: at('10:40', '2026-12-14') }
    expect(topicRows(sampleWindowFile({ topics: [long] }), false)[0]?.timeRange).toBe('Jue 10 16:02–Lun 14 10:40')
  })
})
