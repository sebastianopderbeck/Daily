import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { installDaily, removeDaily } from './__fixtures__/daily'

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
})
