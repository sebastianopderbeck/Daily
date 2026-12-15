import { renderHook } from '@testing-library/react'
import { readDaily, type DailyData } from '../data/readDaily'
import { dailyPayload, installDaily, removeDaily } from '../__fixtures__/daily'
import { useLandingOnce } from './useLandingOnce'

const LANDING_KEY = 'daily:landing-usado'

const dailyWith = (landing?: string): DailyData => {
  installDaily(dailyPayload(undefined, undefined, undefined, landing ? { landing } : {}))
  const daily = readDaily()
  if (!daily) throw new Error('daily not installed')
  return daily
}

describe('useLandingOnce', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    removeDaily()
  })

  it('returns the week once per generation and remembers it', () => {
    const daily = dailyWith('semana')
    const first = renderHook(() => useLandingOnce(daily))
    expect(first.result.current).toBe('semana')
    expect(window.localStorage.getItem(LANDING_KEY)).toBe(daily.generatedAt)
    first.rerender()
    expect(first.result.current).toBe('semana')
    const second = renderHook(() => useLandingOnce(daily))
    expect(second.result.current).toBeNull()
  })

  it('returns null without a landing and stores nothing', () => {
    const { result } = renderHook(() => useLandingOnce(dailyWith()))
    expect(result.current).toBeNull()
    expect(window.localStorage.getItem(LANDING_KEY)).toBeNull()
  })

  it('returns null when that generation was already used', () => {
    const daily = dailyWith('semana')
    window.localStorage.setItem(LANDING_KEY, daily.generatedAt)
    const { result } = renderHook(() => useLandingOnce(daily))
    expect(result.current).toBeNull()
  })

  it('returns the week again for a newer generation', () => {
    window.localStorage.setItem(LANDING_KEY, '2026-12-04T22:00:00.000Z')
    const { result } = renderHook(() => useLandingOnce(dailyWith('semana')))
    expect(result.current).toBe('semana')
  })
})
