import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DayFile } from '../../../domain/types'
import { dayRange } from '../../../domain/days'
import { DEFAULT_SCHEDULE } from '../../../domain/schedule'
import { dayStrip } from '../../../domain/timeline'
import { mondayItem, pr, sampleDayFile, topic } from '../../../domain/__fixtures__/builders'
import Summary from './Summary'

const topics = [
  topic({ start: '16:02', end: '17:25', id: 'w', name: 'Modales a la design-kit' }),
  topic({ start: '09:00', end: '10:00', id: 'o', name: 'Gastos de Uber', repo: 'mio/side-project', branch: 'main', isWork: false }),
]

const dayFile = (overrides: Partial<DayFile> = {}): DayFile =>
  sampleDayFile({
    topics,
    strips: [dayStrip(topics, '2026-12-10', dayRange('2026-12-10'), 660)],
    script: { ayer: ['Migré los modales (#2214)'], hoy: ['Sigo con Tiendas'], necesito: [], source: 'claude' },
    ...overrides,
  })

const timelineCard = (): HTMLElement => {
  const card = screen.getByRole('heading', { name: 'Tu día con Claude' }).closest('section')
  if (!card) throw new Error('Falta la tarjeta del timeline')
  return card
}

const renderSummary = (file: DayFile = dayFile()) =>
  render(
    <Summary
      file={file}
      previousDay={null}
      nextDay={null}
      onNavigate={() => undefined}
      onSwitchPeriod={() => undefined}
      schedule={DEFAULT_SCHEDULE}
      repoDir={null}
    />,
  )

describe('Summary', () => {
  beforeEach(() => localStorage.clear())

  it('keeps the edited text after reloading', async () => {
    const user = userEvent.setup()
    const { unmount } = renderSummary()
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const editor = screen.getByRole('textbox', { name: 'Texto para la daily' })
    await user.clear(editor)
    await user.type(editor, 'Ayer\n- Lo que yo escribí')
    await user.click(screen.getByRole('button', { name: 'Listo' }))
    unmount()
    renderSummary()
    expect(screen.getByText('Lo que yo escribí')).toBeInTheDocument()
  })

  it('copies the text', async () => {
    const user = userEvent.setup()
    renderSummary()
    await user.click(screen.getByRole('button', { name: 'Copiar' }))
    expect(await navigator.clipboard.readText()).toBe('Ayer\n- Migré los modales (#2214)\n\nHoy\n- Sigo con Tiendas')
  })

  it('shows the schedule card', () => {
    renderSummary()
    expect(screen.getByRole('heading', { name: 'Horario de la daily' })).toBeInTheDocument()
  })

  it('shows the GitHub error in its panel', () => {
    renderSummary(dayFile({ pullRequests: { open: [], mergedToday: [], fetchedAt: '', error: 'gh: not logged in' } }))
    expect(screen.getByText('GitHub no respondió: gh: not logged in')).toBeInTheDocument()
  })

  it('shows the Monday error in its panel', () => {
    renderSummary(
      dayFile({
        monday: { items: [], linkedItems: [], linkedError: null, boardUrl: null, inProgressLabel: 'En Desarrollo', fetchedAt: '', error: 'Falta el token' },
      }),
    )
    expect(screen.getByText('Monday no respondió: Falta el token')).toBeInTheDocument()
  })

  it('reveals the other projects lane and rows', async () => {
    const user = userEvent.setup()
    renderSummary()
    expect(screen.queryByText('Otros proyectos')).not.toBeInTheDocument()
    expect(screen.queryByText('Gastos de Uber')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mostrar' }))
    expect(screen.getByText('Otros proyectos')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Gastos de Uber')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Solo Acme' })).not.toBeChecked()
  })

  it('says there was no work', () => {
    renderSummary(
      dayFile({
        topics: [],
        strips: [dayStrip([], '2026-12-13', dayRange('2026-12-13'), null)],
        script: { ayer: [], hoy: [], necesito: [], source: 'rules' },
        stats: { ...sampleDayFile().stats, sessions: 0, hiddenSessions: 0, hiddenRepos: [] },
      }),
    )
    expect(screen.getAllByText('No hubo sesiones de trabajo este día').length).toBeGreaterThan(0)
  })

  it('says when the text came from Duet', () => {
    renderSummary(dayFile({ script: { ayer: ['Migré los modales'], hoy: [], necesito: [], source: 'duet' } }))
    expect(screen.getByText('Armado por Duet')).toBeInTheDocument()
  })

  it('paints the timeline with the state of the story', () => {
    renderSummary(
      dayFile({
        pullRequests: { open: [pr({ mondayItemId: '77' })], mergedToday: [], fetchedAt: '', error: null },
        monday: { ...sampleDayFile().monday, linkedItems: [mondayItem({ id: '77', name: 'Modales que faltaban', status: 'Code Review' })] },
      }),
    )
    const bar = within(timelineCard()).getByRole('link', { name: 'Modales que faltaban' })
    expect(bar).toHaveAttribute('href', '#/2026-12-10/tema/w')
    expect(bar).toHaveAttribute('title', 'Modales a la design-kit · 16:02–17:25 · 1 h 23 m\nStory: Modales que faltaban · Code Review')
    expect(within(timelineCard()).getByText('Code Review')).toBeInTheDocument()
  })

  it('says the timeline has no GitHub data when GitHub failed', () => {
    renderSummary(dayFile({ pullRequests: { open: [], mergedToday: [], fetchedAt: '', error: 'gh: not logged in' } }))
    expect(within(timelineCard()).getByText('Sin datos de GitHub')).toBeInTheDocument()
  })

  it('links each topic to its detail', () => {
    renderSummary()
    expect(within(screen.getByRole('table')).getByRole('link', { name: 'Modales a la design-kit' })).toHaveAttribute('href', '#/2026-12-10/tema/w')
  })
})
