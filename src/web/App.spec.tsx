import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { dailyPayload, fridayWindow, installDaily, mondayWindow, removeDaily } from './__fixtures__/daily'

describe('App', () => {
  beforeEach(() => {
    window.location.hash = ''
    localStorage.clear()
  })

  afterEach(removeDaily)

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
})
