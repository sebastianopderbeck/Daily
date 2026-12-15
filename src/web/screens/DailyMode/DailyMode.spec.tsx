import { act, fireEvent, render, screen } from '@testing-library/react'
import { sampleDayFile, sampleWindowFile } from '../../../domain/__fixtures__/builders'
import DailyMode from './DailyMode'

describe('DailyMode', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
  })

  afterEach(() => vi.useRealTimers())

  const renderMode = () =>
    render(
      <DailyMode
        file={sampleDayFile({ script: { ayer: ['Migré los modales'], hoy: ['Sigo con Tiendas'], necesito: [], source: 'claude' } })}
        onBack={() => undefined}
      />,
    )

  it('counts down from 1:30 after a tap and stops at 0:00', () => {
    renderMode()
    const timer = screen.getByRole('button', { name: /Cronómetro/ })
    expect(timer).toHaveTextContent('1:30')
    fireEvent.click(timer)
    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(timer).toHaveTextContent('1:00')
    act(() => {
      vi.advanceTimersByTime(120_000)
    })
    expect(timer).toHaveTextContent('0:00')
  })

  it('shows the edited text when there is one', () => {
    localStorage.setItem('daily:script:2026-12-10', 'Ayer\n- Lo que edité')
    renderMode()
    expect(screen.getByText('Lo que edité')).toBeInTheDocument()
    expect(screen.queryByText('Migré los modales')).not.toBeInTheDocument()
  })

  it('shows the three blocks', () => {
    renderMode()
    expect(screen.getByText('Migré los modales')).toBeInTheDocument()
    expect(screen.getByText('Sigo con Tiendas')).toBeInTheDocument()
    expect(screen.getByText('Nada para destacar')).toBeInTheDocument()
  })

  it('reads the window text and its own edits', () => {
    localStorage.setItem('daily:script:2026-12-14', 'Ayer\n- Lo del día')
    localStorage.setItem('daily:script:ventana:2026-12-14', 'Ayer\n- Lo de la ventana')
    render(<DailyMode file={sampleWindowFile()} onBack={() => undefined} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Qué hice desde el viernes' })).toBeInTheDocument()
    expect(screen.getByText('Lo de la ventana')).toBeInTheDocument()
    expect(screen.queryByText('Lo del día')).not.toBeInTheDocument()
    expect(screen.getByText('Tu turno · lunes 14, 11:00')).toBeInTheDocument()
  })
})
