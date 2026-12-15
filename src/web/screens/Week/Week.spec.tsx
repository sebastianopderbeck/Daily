import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DayFile, DayKey, Topic, WeekSnapshots } from '../../../domain/types'
import { at, mondayItem, pr, sampleDayFile, topicOn } from '../../../domain/__fixtures__/builders'
import { dailyPayload, installDaily, removeDaily } from '../../__fixtures__/daily'
import { endEntrance } from '../../motion/entrance'
import App from '../../App'

const modales = (day: DayKey, from: string, to: string): Topic => topicOn(day, from, to, { id: 'acme-web-app--feat-x', name: 'Modales a la design-kit' })

const filtros = (day: DayKey, from: string, to: string): Topic =>
  topicOn(day, from, to, { id: 'acme-web-app--feat-y', branch: 'feat/y', name: 'Filtros avanzados' })

const uber = topicOn('2026-12-08', '13:00', '14:00', {
  id: 'mio-side-project--main',
  repo: 'mio/side-project',
  branch: 'main',
  name: 'Gastos de Uber',
  isWork: false,
})

const merged = pr({ number: 2214, state: 'MERGED', mergedAt: at('12:00', '2026-12-11'), title: 'Modales que faltaban con la design-kit' })

const open = pr({ number: 2215, branch: 'feat/y', title: 'Filtros avanzados con la design-kit', url: 'https://github.com/acme/web-app/pull/2215' })

const week: DayFile[] = [
  sampleDayFile({ day: '2026-12-07', topics: [modales('2026-12-07', '09:00', '11:00')] }),
  sampleDayFile({ day: '2026-12-08', topics: [modales('2026-12-08', '10:00', '12:00'), uber] }),
  sampleDayFile({ day: '2026-12-09', topics: [filtros('2026-12-09', '09:00', '10:30')] }),
  sampleDayFile({ day: '2026-12-10', topics: [modales('2026-12-10', '15:00', '16:00')] }),
  sampleDayFile({
    day: '2026-12-11',
    topics: [filtros('2026-12-11', '09:00', '11:00')],
    pullRequests: { open: [open], mergedToday: [merged], fetchedAt: '2026-12-11T21:00:00.000Z', error: null },
  }),
]

const nextMonday = sampleDayFile({ day: '2026-12-14', topics: [filtros('2026-12-14', '09:00', '10:00')] })

const cardOf = (title: string): HTMLElement => {
  const card = screen.getByRole('heading', { name: title }).closest('section')
  if (!card) throw new Error(`Falta la tarjeta ${title}`)
  return card
}

const dayBars = (): HTMLElement[] => within(screen.getByRole('list', { name: 'Tiempo por día' })).getAllByRole('listitem')

describe('Week', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    installDaily(dailyPayload([...week, nextMonday]))
    window.location.hash = '#/semana/2026-12-07'
  })

  afterEach(() => {
    removeDaily()
    endEntrance()
    window.location.hash = ''
    vi.restoreAllMocks()
  })

  it('shows the week with its numbers', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Cómo fue tu semana' })).toBeInTheDocument()
    expect(screen.getByText('Tiempo con Claude')).toBeInTheDocument()
    expect(dayBars()).toHaveLength(7)
  })

  it('adds the other repos when the check is off', async () => {
    render(<App />)
    expect(within(cardOf('Por repo')).queryByText('side-project')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Solo Acme' }))
    expect(within(cardOf('Por repo')).getByText('side-project')).toBeInTheDocument()
  })

  it('adds the other topics when the check is off', async () => {
    render(<App />)
    expect(within(cardOf('Temas de la semana')).queryByRole('link', { name: 'Gastos de Uber' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Solo Acme' }))
    expect(within(cardOf('Temas de la semana')).getByRole('link', { name: 'Gastos de Uber' })).toBeInTheDocument()
  })

  it('lists the merged PR and the one still open', () => {
    render(<App />)
    expect(within(cardOf('Mergeados esta semana')).getByRole('link', { name: '#2214' })).toHaveAttribute('href', merged.url)
    expect(within(cardOf('Mergeados esta semana')).getByText('Modales que faltaban con la design-kit')).toBeInTheDocument()
    expect(within(cardOf('Mergeados esta semana')).getByText('5 h con Claude')).toBeInTheDocument()
    expect(within(cardOf('Sigue abierto')).getByRole('link', { name: '#2215' })).toHaveAttribute('href', open.url)
    expect(within(cardOf('Sigue abierto')).queryByRole('link', { name: '#2214' })).not.toBeInTheDocument()
  })

  it('keeps the same bar when moving to another week', async () => {
    render(<App />)
    const [monday] = dayBars()
    await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    expect(await screen.findByText('14 – 20 dic')).toBeInTheDocument()
    expect(window.location.hash).toBe('#/semana/2026-12-14')
    expect(dayBars()[0]).toBe(monday)
  })

  it('keeps the switch and the arrows on a week without data', async () => {
    window.location.hash = '#/semana/2026-11-02'
    render(<App />)
    expect(screen.getByText('No hay datos para esa semana')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Cómo fue tu semana' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Semana' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('checkbox', { name: 'Solo Acme' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Semana anterior' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }))
    expect(window.location.hash).toBe('#/semana/2026-12-07')
    expect(await screen.findByText('Tiempo con Claude')).toBeInTheDocument()
  })

  it('goes back to the days from a week without data', async () => {
    window.location.hash = '#/semana/2026-11-02'
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día' }))
    expect(window.location.hash).toBe('#/2026-12-14')
  })

  it('explains what came out of the time when the week had no work', () => {
    const quiet = sampleDayFile({ day: '2026-11-04', topics: [], stats: { ...sampleDayFile().stats, sessions: 0, prompts: 0, activeMs: 0 } })
    installDaily(dailyPayload([quiet, ...week, nextMonday]))
    window.location.hash = '#/semana/2026-11-02'
    render(<App />)
    expect(within(cardOf('Qué salió de ese tiempo')).getByText('No hubo sesiones de trabajo esta semana')).toBeInTheDocument()
    expect(within(cardOf('Qué salió de ese tiempo')).queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('shows what moved in Monday from the snapshots of the week', () => {
    const stores = mondayItem({ id: '7', name: 'Configuración de Tiendas', status: 'En Desarrollo' })
    const snapshots: WeekSnapshots = {
      week: '2026-12-07',
      inicio: { takenAt: at('10:55', '2026-12-07'), items: [stores, mondayItem({ id: '8', name: 'Sidebar' })], linkedItems: [] },
      cierre: { takenAt: at('18:00', '2026-12-11'), items: [{ ...stores, status: 'En Review' }, mondayItem({ id: '8', name: 'Sidebar' })], linkedItems: [] },
    }
    installDaily(dailyPayload([...week, nextMonday], undefined, [], { weeks: { '2026-12-07': snapshots } }))
    render(<App />)
    const card = cardOf('Monday: lo que se movió')
    const move = within(card).getByRole('link', { name: 'Configuración de Tiendas' }).closest('li')
    if (!move) throw new Error('Falta el movimiento')
    expect(within(move).getByText('En Desarrollo')).toBeInTheDocument()
    expect(within(move).getByText('En Review')).toBeInTheDocument()
    expect(within(card).getByText('1 sin cambios en la semana')).toBeInTheDocument()
  })
})
