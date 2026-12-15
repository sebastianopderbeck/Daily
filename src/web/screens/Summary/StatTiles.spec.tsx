import { render, screen } from '@testing-library/react'
import type { StatTile } from '../../../domain/daySummary'
import StatTiles from './StatTiles'
import styles from './StatTiles.module.css'

const tile = (overrides: Partial<StatTile> = {}): StatTile => ({ id: 'time', label: 'Tiempo con Claude', value: '22 h 40 m', detail: '', ...overrides })

const detailOf = (text: string): HTMLElement | null => screen.getByText(text, { exact: false }).closest(`.${styles.detail}`)

describe('StatTiles', () => {
  it('shows a day tile as before', () => {
    render(<StatTiles tiles={[tile({ detail: 'Ninguna en worktrees' })]} />)
    const detail = screen.getByText('Ninguna en worktrees')
    expect(detail).toHaveClass(styles.detail)
    expect(detail).not.toHaveClass(styles.alert)
    expect(detail.children).toHaveLength(0)
  })

  it('colors a comparison that went well', () => {
    render(<StatTiles tiles={[tile({ comparison: { text: '▲ 2 h 15 m vs semana anterior', tone: 'good' } })]} />)
    const comparison = screen.getByText('▲ 2 h 15 m vs semana anterior')
    expect(comparison).toHaveClass(styles.comparison, styles.good)
    expect(comparison).not.toHaveClass(styles.bad, styles.neutral)
    expect(comparison.parentElement).toHaveTextContent(/^▲ 2 h 15 m vs semana anterior$/)
  })

  it('colors a comparison that went badly', () => {
    render(<StatTiles tiles={[tile({ comparison: { text: '▼ 1 vs semana anterior', tone: 'bad' } })]} />)
    expect(screen.getByText('▼ 1 vs semana anterior')).toHaveClass(styles.comparison, styles.bad)
  })

  it('keeps an unchanged comparison neutral', () => {
    render(<StatTiles tiles={[tile({ comparison: { text: 'Igual que la semana anterior', tone: 'neutral' } })]} />)
    expect(screen.getByText('Igual que la semana anterior')).toHaveClass(styles.comparison, styles.neutral)
  })

  it('adds the detail after the comparison', () => {
    render(<StatTiles tiles={[tile({ detail: '+1.240 −380 líneas', comparison: { text: '▲ 1 vs semana anterior', tone: 'good' } })]} />)
    expect(detailOf('+1.240 −380 líneas')).toHaveTextContent('▲ 1 vs semana anterior · +1.240 −380 líneas')
  })

  it('shows an alert detail in the danger color', () => {
    render(<StatTiles tiles={[tile({ detail: 'El más viejo: #398, hace 15 días', alert: true })]} />)
    expect(screen.getByText('El más viejo: #398, hace 15 días')).toHaveClass(styles.detail, styles.alert)
  })
})
