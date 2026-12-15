import { storyMark, storyMarks, UNKNOWN_MARK } from './storyMarks'
import type { TopicStory } from './topicStories'
import { decodeDayFile } from './dayFileCodec'
import { mondayItem, sampleDayFile } from './__fixtures__/builders'

const story = (status: string): TopicStory => ({ kind: 'story', item: mondayItem({ name: 'Modales que faltaban', status }) })

describe('storyMark', () => {
  it('paints a story with the color of its state', () => {
    expect(storyMark(story('Code Review'), false)).toEqual({
      tone: 'review',
      legend: 'Code Review',
      storyName: 'Modales que faltaban',
      detail: 'Story: Modales que faltaban · Code Review',
    })
    expect(storyMark(story('En Desarrollo'), false).tone).toBe('progress')
    expect(storyMark(story('Listo para QA'), false).tone).toBe('done')
  })

  it('keeps a waiting state neutral with its own name', () => {
    expect(storyMark(story('En Espera de Producto'), false)).toMatchObject({ tone: 'neutral', legend: 'En Espera de Producto' })
  })

  it('says a story has no state when Monday left it empty', () => {
    expect(storyMark(story(''), false)).toEqual({
      tone: 'neutral',
      legend: 'Sin estado',
      storyName: 'Modales que faltaban',
      detail: 'Story: Modales que faltaban',
    })
  })

  it('marks a story Monday did not return as without state', () => {
    expect(storyMark({ kind: 'unknown' }, false)).toEqual(UNKNOWN_MARK)
    expect(UNKNOWN_MARK).toEqual({ tone: 'neutral', legend: 'Sin estado', storyName: null, detail: 'Story sin datos en Monday' })
  })

  it('flags a pull request without a story', () => {
    expect(storyMark({ kind: 'missing' }, false)).toEqual({ tone: 'missing', legend: 'PR sin story', storyName: null, detail: 'PR sin story' })
  })

  it('marks a topic without a pull request', () => {
    expect(storyMark({ kind: 'none' }, false)).toEqual({ tone: 'sin-pr', legend: 'Sin PR', storyName: null, detail: 'Sin PR' })
  })

  it('does not guess when GitHub failed', () => {
    expect(storyMark(story('Code Review'), true)).toEqual({ tone: 'neutral', legend: 'Sin datos de GitHub', storyName: null, detail: 'Sin datos de GitHub' })
  })
})

describe('storyMarks', () => {
  it('marks every topic of the file', () => {
    const file = sampleDayFile()
    expect(storyMarks(file).get(file.topics[0]?.id ?? '')?.tone).toBe('missing')
  })

  it('marks every bar as without GitHub data when GitHub failed', () => {
    const file = sampleDayFile({ pullRequests: { open: [], mergedToday: [], fetchedAt: '', error: 'gh: not logged in' } })
    expect([...storyMarks(file).values()].map((mark) => mark.legend)).toEqual(['Sin datos de GitHub'])
  })

  it('marks a file saved before the linked stories', () => {
    const { linkedItems: _linkedItems, linkedError: _linkedError, ...monday } = sampleDayFile().monday
    const old = decodeDayFile(JSON.stringify({ ...sampleDayFile(), monday }))
    expect([...storyMarks(old).values()].map((mark) => mark.tone)).toEqual(['missing'])
  })
})
