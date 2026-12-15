import { topicMonday, topicPullRequests, topicSteps } from './topicDetail'
import { at, commitsAt, mondayItem, pr, sampleDayFile, topic } from './__fixtures__/builders'

describe('topicSteps', () => {
  const steps = topicSteps(topic({ start: '16:02', end: '17:25', prompts: 9, toolUses: 230, commits: commitsAt(['16:51', '16:53', '17:09']) }))

  it('starts with the session, groups the commits and ends with the last activity', () => {
    expect(steps.map(({ time, title }) => [time, title])).toEqual([
      ['16:02', 'Empieza a trabajar con Claude'],
      ['16:51', '2 commits'],
      ['17:09', '1 commit'],
      ['17:25', 'Última actividad'],
    ])
  })

  it('keeps the commit titles of each group', () => {
    expect(steps[1]?.lines).toEqual(['commit 16:51', 'commit 16:53'])
    expect(steps[0]?.detail).toBe('9 prompts · ≈ 230 acciones')
  })
})

describe('topicPullRequests', () => {
  it('describes each pull request with its size', () => {
    const file = sampleDayFile({
      pullRequests: {
        open: [pr({ number: 2214, changedFiles: 102, additions: 6713, deletions: 2981, commits: commitsAt(['16:51', '16:53']) })],
        mergedToday: [],
        fetchedAt: '',
        error: null,
      },
    })
    expect(topicPullRequests(file, topic({ start: '16:02', end: '17:25' }))).toEqual([
      {
        key: 'acme/web-app#2214',
        number: 2214,
        title: 'Modales que faltaban con la design-kit',
        url: 'https://github.com/acme/web-app/pull/2214',
        label: 'review',
        variant: 'review',
        meta: '2 commits · 102 archivos',
        additions: '+6.713',
        deletions: '−2.981',
      },
    ])
  })

  it('is empty for a topic without pull requests', () => {
    expect(topicPullRequests(sampleDayFile(), topic({ start: '16:02', end: '17:25', branch: 'feat/otra' }))).toEqual([])
  })
})

describe('topicSteps without commits', () => {
  it('still shows start and end', () => {
    expect(topicSteps(topic({ start: '09:00', end: '09:40' })).map((step) => step.title)).toEqual(['Empieza a trabajar con Claude', 'Última actividad'])
    expect(at('09:00')).toBeInstanceOf(Date)
  })
})

describe('topicMonday', () => {
  it('finds the item linked from the pull requests of the topic', () => {
    const item = mondayItem({ id: '7', status: 'En review' })
    const file = sampleDayFile({
      pullRequests: { open: [pr({ mondayItemId: '7' })], mergedToday: [], fetchedAt: '', error: null },
      monday: { items: [item], linkedItems: [], linkedError: null, boardUrl: null, inProgressLabel: 'En Desarrollo', fetchedAt: '', error: null },
    })
    expect(topicMonday(file, topic({ start: '16:02', end: '17:25' }))).toBe(item)
    expect(topicMonday(file, topic({ start: '16:02', end: '17:25', branch: 'feat/otra' }))).toBeNull()
  })

  it('finds the Monday story among the linked items', () => {
    const linked = mondayItem({ id: '77', status: 'Code Review' })
    const file = sampleDayFile({
      pullRequests: { open: [pr({ mondayItemId: '77' })], mergedToday: [], fetchedAt: '', error: null },
      monday: { ...sampleDayFile().monday, linkedItems: [linked] },
    })
    expect(topicMonday(file, topic({ start: '16:02', end: '17:25' }))).toBe(linked)
  })
})
