import { topicStories, topicStory } from './topicStories'
import { mondayItem, pr, sampleDayFile, topic } from './__fixtures__/builders'

describe('topicStory', () => {
  it('finds the story among the sprint and the linked items', () => {
    const linked = mondayItem({ id: '77', name: 'Modales que faltaban' })
    const file = sampleDayFile({
      pullRequests: { open: [pr({ mondayItemId: '77' })], mergedToday: [], fetchedAt: '', error: null },
      monday: { ...sampleDayFile().monday, linkedItems: [linked] },
    })
    expect(topicStories(file).get(file.topics[0]?.id ?? '')).toEqual({ kind: 'story', item: linked })
  })

  it('flags a pull request without a story', () => {
    expect(topicStory([pr()], [mondayItem()])).toEqual({ kind: 'missing' })
  })

  it('prefers missing when another pull request names an unknown story', () => {
    expect(topicStory([pr({ mondayItemId: '99' }), pr({ number: 2215 })], [mondayItem()])).toEqual({ kind: 'missing' })
  })

  it('marks a story Monday did not return as unknown', () => {
    expect(topicStory([pr({ mondayItemId: '99' })], [mondayItem()])).toEqual({ kind: 'unknown' })
  })

  it('has no story without pull requests', () => {
    const file = sampleDayFile({ topics: [topic({ start: '10:00', end: '11:00', id: 'sin-pr', branch: 'fix/sin-pr' })] })
    expect(topicStories(file).get('sin-pr')).toEqual({ kind: 'none' })
  })
})
