import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PendingFile } from '../../../domain/types'
import { pendingFile, pendingRequest } from '../../../domain/__fixtures__/builders'
import { PendingProvider } from '../../data/pendingContext'
import { samplePending } from '../../__fixtures__/daily'
import { endEntrance } from '../../motion/entrance'
import Pending from './Pending'

const GENERATED_AT = '2026-12-21T13:55:00.000Z'

const renderPending = (file: PendingFile = samplePending) =>
  render(
    <PendingProvider file={file}>
      <Pending file={file} generatedAt={GENERATED_AT} onSwitchPeriod={vi.fn()} />
    </PendingProvider>,
  )

const cardOf = (title: string): HTMLElement => {
  const card = screen.getByRole('heading', { name: title }).closest('section')
  if (!card) throw new Error(`Falta la tarjeta ${title}`)
  return card
}

const rowIn = (group: string, title: string): HTMLElement => within(screen.getByRole('list', { name: group })).getByRole('listitem', { name: title })

const fakeViewTransitions = () => {
  const start = vi.fn((options?: ViewTransitionUpdateCallback | StartViewTransitionOptions): ViewTransition => {
    if (typeof options === 'object') void options.update?.()
    return { finished: Promise.resolve(), ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), skipTransition: vi.fn(), types: new Set<string>() }
  })
  document.startViewTransition = start
  vi.stubGlobal(
    'ViewTransition',
    class {
      get types(): Set<string> {
        return new Set()
      }
    },
  )
  return start
}

describe('Pending', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    endEntrance()
    Reflect.deleteProperty(document, 'startViewTransition')
    vi.unstubAllGlobals()
  })

  it('shows what came up in Slack grouped by state', () => {
    renderPending()
    expect(screen.getByRole('heading', { level: 1, name: 'Qué surgió y falta armar' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lo que surgió en Slack' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sin empezar · 2' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'En curso · 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mostrar 1 hechas' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('says where each request came from, who asked and when', () => {
    renderPending()
    expect(rowIn('Sin empezar · 2', 'Pedido 1')).toHaveTextContent('#dev · Ana · Jue 10, 10:00')
  })

  it('leaves out who asked in a DM with that same person', () => {
    const dm = pendingRequest({ permalink: 'https://acme.slack.com/archives/D1/p7', title: 'Pedido 7', place: { kind: 'dm', person: 'Lu' }, author: 'Lu' })
    renderPending(pendingFile({ requests: [dm] }))
    expect(rowIn('Sin empezar · 1', 'Pedido 7')).toHaveTextContent(/DM con Lu · Jue 10, 10:00/)
    expect(rowIn('Sin empezar · 1', 'Pedido 7')).not.toHaveTextContent('Lu · Lu')
  })

  it('links every row to its Slack message in a new tab', () => {
    renderPending()
    const links = screen.getAllByRole('link', { name: 'Abrir en Slack' })
    expect(links.map((link) => link.getAttribute('href'))).toEqual(samplePending.requests.slice(0, 3).map(({ permalink }) => permalink))
    links.forEach((link) => {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noreferrer')
    })
  })

  it('moves a request to the done ones with Ya está and back with Deshacer', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    expect(within(screen.getByRole('list', { name: 'Sin empezar · 1' })).queryByRole('listitem', { name: 'Pedido 1' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar 2 hechas' }))
    const done = rowIn('Hechas · 2', 'Pedido 1')
    expect(done).toHaveTextContent('marcada por vos')
    expect(screen.getByRole('button', { name: 'Ocultar hechas' })).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(within(done).getByRole('button', { name: 'Deshacer' }))
    expect(rowIn('Sin empezar · 2', 'Pedido 1')).toBeInTheDocument()
  })

  it('discards a request with No va', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 2')).getByRole('button', { name: 'No va' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar 1 descartados' }))
    expect(rowIn('Descartados · 1', 'Pedido 2')).toHaveTextContent('descartada por vos')
  })

  it('regroups the answered request with a view transition', async () => {
    const start = fakeViewTransitions()
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['reubica'] }))
    expect(screen.getByRole('list', { name: 'Sin empezar · 1' })).toBeInTheDocument()
  })

  it('names each row for the regroup transition only', () => {
    renderPending()
    const row = rowIn('Sin empezar · 2', 'Pedido 1')
    expect(row.style.getPropertyValue('--nombre-transicion')).toBe('pedido-https-acme-slack-com-archives-C1-p1')
    expect(row.style.getPropertyValue('view-transition-name')).toBe('')
  })

  it('moves the focus to the next not-started row after Ya está', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    expect(rowIn('Sin empezar · 1', 'Pedido 2')).toHaveFocus()
  })

  it('moves the focus to the inbox heading after closing the last not-started row', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    await userEvent.click(within(rowIn('Sin empezar · 1', 'Pedido 2')).getByRole('button', { name: 'Ya está' }))
    expect(screen.getByRole('heading', { name: 'Lo que surgió en Slack' })).toHaveFocus()
  })

  it('keeps the focus on the restored row after Deshacer', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar 2 hechas' }))
    await userEvent.click(within(rowIn('Hechas · 2', 'Pedido 1')).getByRole('button', { name: 'Deshacer' }))
    expect(rowIn('Sin empezar · 2', 'Pedido 1')).toHaveFocus()
  })

  it('moves the focus to the next question after answering one', async () => {
    const another = pendingRequest({ permalink: 'https://acme.slack.com/archives/C1/p6', title: 'Pedido 6', quote: 'Otra frase', forMe: 'dudoso' })
    renderPending({ ...samplePending, requests: [...samplePending.requests, another] })
    const [first] = within(cardOf('Para confirmar')).getAllByRole('button', { name: 'No es para mí' })
    if (!first) throw new Error('Falta la primera pregunta')
    await userEvent.click(first)
    expect(within(cardOf('Para confirmar')).getByRole('button', { name: 'Sí' })).toHaveFocus()
  })

  it('moves the focus to the inbox heading after answering the last question', async () => {
    renderPending()
    await userEvent.click(within(cardOf('Para confirmar')).getByRole('button', { name: 'No es para mí' }))
    expect(screen.getByRole('heading', { name: 'Lo que surgió en Slack' })).toHaveFocus()
  })

  it('announces where each answered request went', async () => {
    renderPending()
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    expect(screen.getByText('«Pedido 1» marcada por vos')).toHaveAttribute('aria-live', 'polite')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar 2 hechas' }))
    await userEvent.click(within(rowIn('Hechas · 2', 'Pedido 1')).getByRole('button', { name: 'Deshacer' }))
    expect(screen.getByText('«Pedido 1» volvió a Sin empezar')).toHaveAttribute('aria-live', 'polite')
  })

  it('drops a question that is not for the user', async () => {
    renderPending()
    const confirm = cardOf('Para confirmar')
    expect(within(confirm).getByText('"Falta el filtro por fecha"')).toBeInTheDocument()
    await userEvent.click(within(confirm).getByRole('button', { name: 'No es para mí' }))
    expect(screen.queryByRole('heading', { name: 'Para confirmar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mostrar 1 descartados' })).toBeInTheDocument()
  })

  it('counts where the not started requests came from', () => {
    renderPending()
    expect(within(cardOf('De dónde vino')).getByRole('listitem')).toHaveTextContent('#dev2')
  })

  it('warns when the Slack connector is not authorized', () => {
    renderPending({ ...samplePending, lastRun: { at: new Date(GENERATED_AT), slackError: { kind: 'sin-conector', message: 'sin permiso' }, crossError: null } })
    expect(screen.getByRole('status')).toHaveTextContent(
      'No pude leer Slack: el conector de Slack no está autorizado. Conectalo en claude.ai → Configuración → Conectores.',
    )
  })

  it('staggers the rows when the view appears and stops after the last row entered', () => {
    renderPending()
    const page = screen.getByRole('main')
    expect(page).toHaveAttribute('data-entrada')
    const rows = [rowIn('Sin empezar · 2', 'Pedido 1'), rowIn('Sin empezar · 2', 'Pedido 2'), rowIn('En curso · 1', 'Pedido 3')]
    rows.slice(0, -1).forEach((row) => fireEvent.animationEnd(row))
    expect(page).toHaveAttribute('data-entrada')
    fireEvent.animationEnd(rows[2] as HTMLElement)
    expect(page).not.toHaveAttribute('data-entrada')
  })

  it('stops the entrance after the fallback time when no animation ends', () => {
    vi.useFakeTimers()
    try {
      renderPending()
      act(() => vi.advanceTimersByTime(3 * 35 + 300 - 1))
      expect(screen.getByRole('main')).toHaveAttribute('data-entrada')
      act(() => vi.advanceTimersByTime(1))
      expect(screen.getByRole('main')).not.toHaveAttribute('data-entrada')
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not replay the entrance for a row that moves later', async () => {
    renderPending()
    ;[rowIn('Sin empezar · 2', 'Pedido 1'), rowIn('Sin empezar · 2', 'Pedido 2'), rowIn('En curso · 1', 'Pedido 3')].forEach((row) =>
      fireEvent.animationEnd(row),
    )
    await userEvent.click(within(rowIn('Sin empezar · 2', 'Pedido 1')).getByRole('button', { name: 'Ya está' }))
    expect(screen.getByRole('main')).not.toHaveAttribute('data-entrada')
  })

  it('says there is nothing pending without requests', () => {
    renderPending(pendingFile())
    expect(screen.getByText('Nada pendiente de Slack desde el viernes 18')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lo que surgió en Slack' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Para confirmar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'De dónde vino' })).not.toBeInTheDocument()
  })
})
