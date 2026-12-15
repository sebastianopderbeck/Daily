import type { DayFile, MondayItem } from './types'
import { mondayVariant, type StatusVariant } from './statusVariant'
import { topicStories, type TopicStory } from './topicStories'

export type StoryTone = 'progress' | 'review' | 'done' | 'neutral' | 'missing' | 'sin-pr'

export interface StoryMark {
  tone: StoryTone
  legend: string
  storyName: string | null
  detail: string
}

interface Legend {
  tone: StoryTone
  label: string
}

const NO_STATE = 'Sin estado'
const NO_GITHUB = 'Sin datos de GitHub'

const STATUS_TONES = new Map<StatusVariant, StoryTone>([
  ['progress', 'progress'],
  ['review', 'review'],
  ['done', 'done'],
])

const TONE_ORDER: StoryTone[] = ['progress', 'review', 'done', 'neutral', 'missing', 'sin-pr']

const TRAILING_LEGENDS = new Set([NO_STATE, NO_GITHUB])

export const UNKNOWN_MARK: StoryMark = { tone: 'neutral', legend: NO_STATE, storyName: null, detail: 'Story sin datos en Monday' }

const NO_GITHUB_MARK: StoryMark = { tone: 'neutral', legend: NO_GITHUB, storyName: null, detail: NO_GITHUB }

const MISSING_MARK: StoryMark = { tone: 'missing', legend: 'PR sin story', storyName: null, detail: 'PR sin story' }

const NO_PR_MARK: StoryMark = { tone: 'sin-pr', legend: 'Sin PR', storyName: null, detail: 'Sin PR' }

const itemMark = ({ name, status }: MondayItem): StoryMark => {
  const state = status.trim()
  if (state === '') return { tone: 'neutral', legend: NO_STATE, storyName: name, detail: `Story: ${name}` }
  return { tone: STATUS_TONES.get(mondayVariant(state)) ?? 'neutral', legend: state, storyName: name, detail: `Story: ${name} · ${state}` }
}

export const storyMark = (story: TopicStory, githubFailed: boolean): StoryMark => {
  if (githubFailed) return NO_GITHUB_MARK
  if (story.kind === 'story') return itemMark(story.item)
  if (story.kind === 'missing') return MISSING_MARK
  return story.kind === 'none' ? NO_PR_MARK : UNKNOWN_MARK
}

export const storyMarks = (file: DayFile): Map<string, StoryMark> => {
  const githubFailed = file.pullRequests.error !== null
  return new Map([...topicStories(file)].map(([topicId, story]) => [topicId, storyMark(story, githubFailed)]))
}

export const compareLegends = (a: Legend, b: Legend): number =>
  TONE_ORDER.indexOf(a.tone) - TONE_ORDER.indexOf(b.tone) ||
  Number(TRAILING_LEGENDS.has(a.label)) - Number(TRAILING_LEGENDS.has(b.label)) ||
  a.label.localeCompare(b.label, 'es')
