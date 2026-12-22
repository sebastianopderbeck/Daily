import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { endEntrance, startEntrance } from './motion/entrance'
import { dailyPayload, friday, fridayWindow, installDaily, mondayWindow, removeDaily, samplePending, thursday, wednesday } from './__fixtures__/daily'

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

const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')

const scrolledTo = (y: number): void => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
}

const nextHashChange = (): Promise<Event> => new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }))

describe('App', () => {
  beforeEach(() => {
    window.location.hash = ''
    localStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  })

  afterEach(() => {
    removeDaily()
    endEntrance()
    if (originalScrollY) Object.defineProperty(window, 'scrollY', originalScrollY)
    Reflect.deleteProperty(document, 'startViewTransition')
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('shows the previous business day of the run by default', () => {
    installDaily()
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
  })

  it('goes to the previous day', async () => {
    installDaily()
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(window.location.hash).toBe('#/2026-12-10')
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el jueves 10' })).toBeInTheDocument()
  })

  it('opens the daily mode from the hash', () => {
    installDaily()
    window.location.hash = '#/2026-12-11/daily'
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qué hice el viernes' })).toBeInTheDocument()
  })

  it('opens a topic from the hash', () => {
    installDaily()
    window.location.hash = '#/2026-12-10/tema/acme-web-app--feat-x'
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Modales a la design-kit' })).toBeInTheDocument()
  })

  it('explains what to do without data', () => {
    render(<App />)
    expect(screen.getByText('Todavía no hay datos: corré bun run daily')).toBeInTheDocument()
  })

  it('switches to the window of the next daily and back', async () => {
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Daily a daily' }))
    expect(window.location.hash).toBe('#/ventana/2026-12-14')
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste desde la daily del viernes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Daily a daily' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Día' }))
    expect(window.location.hash).toBe('#/2026-12-11')
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
  })

  it('opens the last chosen view when there is no route', () => {
    localStorage.setItem('daily:vista', 'ventana')
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qué hiciste desde la daily del viernes' })).toBeInTheDocument()
  })

  it('remembers the chosen view', async () => {
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Daily a daily' }))
    expect(localStorage.getItem('daily:vista')).toBe('ventana')
  })

  it('explains a window view without data and goes back to the days', async () => {
    localStorage.setItem('daily:vista', 'ventana')
    installDaily()
    render(<App />)
    expect(screen.getByText('Todavía no hay datos de daily a daily: se arman en la próxima corrida (o corré bun run daily)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ver por día' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
  })

  it('moves between windows with the arrows', async () => {
    localStorage.setItem('daily:vista', 'ventana')
    installDaily(dailyPayload(undefined, undefined, [fridayWindow, mondayWindow]))
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(window.location.hash).toBe('#/ventana/2026-12-11')
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste desde la daily del jueves' })).toBeInTheDocument()
  })

  it('reads a page written before the windows existed', () => {
    localStorage.setItem('daily:vista', 'ventana')
    const { generatedAt, days } = dailyPayload()
    installDaily({ generatedAt, days })
    render(<App />)
    expect(screen.getByText('Todavía no hay datos de daily a daily: se arman en la próxima corrida (o corré bun run daily)')).toBeInTheDocument()
  })

  it('goes back to the day view with the browser after switching', async () => {
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    expect(window.location.hash).toBe('#/2026-12-11')
    await userEvent.click(screen.getByRole('button', { name: 'Daily a daily' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste desde la daily del viernes' })).toBeInTheDocument()
    window.history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
  })

  it('animates the arrow once, going back', async () => {
    const start = fakeViewTransitions()
    installDaily()
    render(<App />)
    const hashChanged = nextHashChange()
    await userEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    await hashChanged
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el jueves 10' })).toBeInTheDocument()
    expect(start).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['atras'] }))
  })

  it('animates the switch as a change of view', async () => {
    const start = fakeViewTransitions()
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Daily a daily' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste desde la daily del viernes' })).toBeInTheDocument()
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['cambio'] }))
  })

  it('moves the focus to the new heading and to the top when entering a topic', async () => {
    installDaily()
    render(<App />)
    await userEvent.click(within(screen.getByRole('table')).getByRole('link', { name: 'Configuración de Tiendas' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Configuración de Tiendas' })
    expect(heading).toHaveFocus()
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('keeps the focus on the arrow when moving between days', async () => {
    installDaily(dailyPayload([wednesday, thursday, friday]))
    window.location.hash = '#/2026-12-09'
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el jueves 10' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Día siguiente' })).toHaveFocus()
  })

  it('moves the focus to the heading when the arrow gets disabled', async () => {
    installDaily()
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el jueves 10' })).toHaveFocus()
  })

  it('animates the browser back as going back', async () => {
    const start = fakeViewTransitions()
    installDaily()
    render(<App />)
    await userEvent.click(within(screen.getByRole('table')).getByRole('link', { name: 'Configuración de Tiendas' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Configuración de Tiendas' })).toBeInTheDocument()
    expect(start).toHaveBeenLastCalledWith(expect.objectContaining({ types: ['adelante'] }))
    window.history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
    expect(start).toHaveBeenLastCalledWith(expect.objectContaining({ types: ['atras'] }))
  })

  it('ends the entrance after the first render', async () => {
    installDaily()
    startEntrance()
    render(<App />)
    await waitFor(() => expect(document.documentElement).not.toHaveAttribute('data-entrance'))
  })

  it('stays still when choosing the view already shown', async () => {
    const start = fakeViewTransitions()
    installDaily()
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Día' }))
    expect(start).not.toHaveBeenCalled()
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('switches to the week without remembering it as the chosen view', async () => {
    installDaily()
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }))
    expect(window.location.hash).toBe('#/semana/2026-12-07')
    expect(await screen.findByRole('heading', { level: 1, name: 'Cómo fue tu semana' })).toBeInTheDocument()
    expect(localStorage.getItem('daily:vista')).not.toBe('semana')
  })

  it('switches from the Monday window to the last week with data', async () => {
    localStorage.setItem('daily:vista', 'ventana')
    installDaily(dailyPayload(undefined, undefined, [mondayWindow]))
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }))
    expect(window.location.hash).toBe('#/semana/2026-12-07')
    expect(await screen.findByText('7 – 13 dic')).toBeInTheDocument()
    expect(screen.queryByText('No hay datos para esa semana')).not.toBeInTheDocument()
  })

  it('lands on the week only once after the Friday run', () => {
    installDaily(dailyPayload(undefined, undefined, [], { landing: 'semana' }))
    const { unmount } = render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Cómo fue tu semana' })).toBeInTheDocument()
    unmount()
    window.location.hash = ''
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
  })

  it('explains a week without data', () => {
    installDaily()
    window.location.hash = '#/semana/2026-11-02'
    render(<App />)
    expect(screen.getByText('No hay datos para esa semana')).toBeInTheDocument()
  })

  it('returns to where it was when going back from a topic', async () => {
    installDaily()
    render(<App />)
    scrolledTo(640)
    await userEvent.click(within(screen.getByRole('table')).getByRole('link', { name: 'Configuración de Tiendas' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Configuración de Tiendas' })).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
    scrolledTo(0)
    window.history.back()
    expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el viernes 11' })).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  describe('pending badge', () => {
    it('shows the not-started count on the Pendientes option', () => {
      installDaily(dailyPayload(undefined, undefined, [], { pendientes: samplePending }))
      render(<App />)
      const option = screen.getByRole('button', { name: /Pendientes/ })
      expect(option).toHaveAccessibleName('Pendientes 2 sin empezar')
      expect(within(option).getByText('2')).toHaveAttribute('aria-hidden', 'true')
    })

    it('has no Pendientes option without pending data', () => {
      installDaily()
      render(<App />)
      expect(screen.queryByRole('button', { name: /Pendientes/ })).not.toBeInTheDocument()
    })

    it('discounts the requests the user closed', () => {
      localStorage.setItem('daily:pendientes:respuestas', JSON.stringify({ [`${samplePending.requests[0]?.permalink}|cierre`]: 'hecho' }))
      installDaily(dailyPayload(undefined, undefined, [], { pendientes: samplePending }))
      render(<App />)
      expect(screen.getByRole('button', { name: /Pendientes/ })).toHaveAccessibleName('Pendientes 1 sin empezar')
    })

    it('opens the Pendientes tab from the hash', () => {
      installDaily(dailyPayload(undefined, undefined, [], { pendientes: samplePending }))
      window.location.hash = '#/pendientes/2026-12-10'
      render(<App />)
      expect(screen.getByRole('heading', { level: 1, name: 'Qué surgió y falta armar' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Pendientes/ })).toHaveAttribute('aria-pressed', 'true')
    })

    it('explains how to turn the tab on when the page has no pending data', () => {
      installDaily()
      window.location.hash = '#/pendientes/2026-12-10'
      render(<App />)
      expect(screen.getByText('Pendientes de Slack está apagado: sumá "slack" a ~/.daily/config.json')).toBeInTheDocument()
    })

    it('goes back to the day view from the turned off tab', async () => {
      installDaily()
      window.location.hash = '#/pendientes/2026-12-10'
      render(<App />)
      await userEvent.click(screen.getByRole('button', { name: 'Ver por día' }))
      expect(await screen.findByRole('heading', { level: 1, name: 'Qué hiciste el jueves 10' })).toBeInTheDocument()
    })

    it('renders pending data with the wrong shape without crashing', () => {
      const [first] = samplePending.requests
      const pendientes = { ...samplePending, requests: [{ permalink: 'x' }, { ...first, links: [{ id: 'roto', certainty: 'seguro' }] }] }
      installDaily(dailyPayload(undefined, undefined, [], { pendientes }))
      window.location.hash = '#/pendientes/2026-12-11'
      render(<App />)
      expect(screen.getByRole('heading', { level: 1, name: 'Qué surgió y falta armar' })).toBeInTheDocument()
      expect(within(screen.getByRole('list', { name: 'Sin empezar · 1' })).getByRole('listitem', { name: 'Pedido 1' })).toBeInTheDocument()
    })

    it('goes to the pending route without changing the stored view', async () => {
      installDaily(dailyPayload(undefined, undefined, [], { pendientes: samplePending }))
      render(<App />)
      await userEvent.click(screen.getByRole('button', { name: /Pendientes/ }))
      expect(window.location.hash).toBe('#/pendientes/2026-12-11')
      expect(localStorage.getItem('daily:vista')).toBeNull()
    })
  })
})
