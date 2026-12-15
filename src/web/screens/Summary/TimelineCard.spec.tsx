import { act, render, screen } from '@testing-library/react'
import type { DayKey, DayStrip, TimelineBar, TimelineLane } from '../../../domain/types'
import type { StoryMark } from '../../../domain/storyMarks'
import { OTHER_PROJECTS_LANE } from '../../../domain/timeline'
import TimelineCard from './TimelineCard'

const platform = vi.hoisted(() => ({ hasInterestInvokers: true }))

vi.mock('../../platform/interestInvokers', () => ({ supportsInterestInvokers: () => platform.hasInterestInvokers }))

const bar = (overrides: Partial<TimelineBar>): TimelineBar => ({
  topicId: 't1',
  label: 'Modales a la design-kit',
  title: 'Modales a la design-kit · 16:02–17:25',
  time: '16:02–17:25 · 1 h 23 m',
  leftPct: 67,
  widthPct: 12,
  track: 0,
  ...overrides,
})

const workLane: TimelineLane = {
  repo: 'acme/web-app',
  isWork: true,
  tracks: 1,
  bars: [bar({}), bar({ topicId: 't2', label: 'Filtros avanzados', time: '10:30–10:33 · 3 m', leftPct: 20, widthPct: 3 })],
}

const otherLane: TimelineLane = {
  repo: OTHER_PROJECTS_LANE,
  isWork: false,
  tracks: 1,
  bars: [bar({ topicId: 'x', label: 'Gastos', time: '09:12–09:30 · 18 m', leftPct: 10, widthPct: 3 })],
}

const strip = (day: DayKey): DayStrip => ({
  day,
  timeline: { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [workLane] },
  timelineAll: { startHour: 8, endHour: 20, dailyMinutes: 660, lanes: [workLane, otherLane] },
})

const review: StoryMark = { tone: 'review', legend: 'Code Review', storyName: 'Modales que faltaban', detail: 'Story: Modales que faltaban · Code Review' }

const renderCard = (strips: DayStrip[] = [strip('2026-12-10')]) =>
  render(
    <TimelineCard
      title="Tu día con Claude"
      emptyText="No hubo sesiones de trabajo este día"
      period="dia"
      day="2026-12-10"
      strips={strips}
      marks={new Map([['t1', review]])}
      showOthers
      hiddenText={null}
      onToggleOthers={() => {}}
    />,
  )

const hintOf = (trigger: HTMLElement): HTMLElement => {
  const hint = document.getElementById(trigger.getAttribute('interestfor') ?? '')
  if (!hint) throw new Error('La barra no tiene tooltip')
  return hint
}

const toggle = (hint: HTMLElement, newState: 'open' | 'closed') =>
  act(() => {
    hint.dispatchEvent(Object.assign(new Event('toggle'), { newState }))
  })

describe('TimelineCard hints', () => {
  beforeEach(() => {
    platform.hasInterestInvokers = true
  })

  it('opens a hint with the topic, its time and its state from a bar', () => {
    renderCard()
    const link = screen.getByRole('link', { name: 'Modales que faltaban' })
    const hint = hintOf(link)
    expect(hint).toHaveAttribute('popover', 'hint')
    expect(hint).toHaveAttribute('role', 'tooltip')
    expect(hint).toHaveTextContent('Modales a la design-kit')
    expect(hint).toHaveTextContent('16:02–17:25 · 1 h 23 m')
    expect(hint).toHaveTextContent('Story: Modales que faltaban · Code Review')
    expect(link).toHaveAttribute('aria-describedby', hint.id)
    expect(link).not.toHaveAttribute('title')
  })

  it('names a narrow bar after its hint', () => {
    renderCard()
    const link = screen.getByRole('link', { name: /Filtros avanzados/ })
    expect(link).toHaveAttribute('aria-labelledby', hintOf(link).id)
    expect(link).not.toHaveAttribute('aria-describedby')
    expect(hintOf(link)).toHaveTextContent('10:30–10:33 · 3 m')
  })

  it('lets a bar of another project show its hint on hover and on click', () => {
    renderCard()
    const button = screen.getByRole('button', { name: /Gastos/ })
    const hint = hintOf(button)
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('popovertarget', hint.id)
    expect(button).toHaveAttribute('popovertargetaction', 'show')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(hint).toHaveTextContent('09:12–09:30 · 18 m')
    expect(hint).not.toHaveTextContent('Story')
    toggle(hint, 'open')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    toggle(hint, 'closed')
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('gives every hint of a window its own id', () => {
    renderCard([strip('2026-12-11'), strip('2026-12-12')])
    const ids = [...document.querySelectorAll('[popover]')].map((hint) => hint.id)
    expect(ids).toHaveLength(6)
    expect(new Set(ids).size).toBe(6)
  })

  it('keeps the title of the browser where there are no interest invokers', () => {
    platform.hasInterestInvokers = false
    renderCard()
    const link = screen.getByRole('link', { name: 'Modales que faltaban' })
    expect(link).toHaveAttribute('title', 'Modales a la design-kit · 16:02–17:25 · 1 h 23 m\nStory: Modales que faltaban · Code Review')
    expect(link).not.toHaveAttribute('interestfor')
    expect(document.querySelector('[popover]')).toBeNull()
  })
})
