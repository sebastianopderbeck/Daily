import { useCallback, useMemo } from 'react'
import type { DayFile, DayKey, PeriodKind } from '../../domain/types'
import { dayKeyOf } from '../../domain/days'
import { adjacentDays, landingRoute, navigableDays, navigableWindows, switchRoute, type Route } from '../../domain/navigation'
import type { DailyData } from '../data/readDaily'
import { useHashRoute } from './useHashRoute'
import { usePeriodPreference } from './usePeriodPreference'

interface DailyNavigation {
  route: Route
  file: DayFile | null
  previous: DayKey | null
  next: DayKey | null
  navigate: (route: Route) => void
  switchPeriod: (period: PeriodKind) => void
}

export const useDailyNavigation = (daily: DailyData): DailyNavigation => {
  const [preferred, setPreferred] = usePeriodPreference()
  const today = dayKeyOf(new Date(daily.generatedAt))
  const landing = useMemo(() => landingRoute(preferred, today, daily.days, daily.windows), [preferred, today, daily])
  const [route, navigate] = useHashRoute(landing)
  const files = route.period === 'ventana' ? daily.windows : daily.days
  const file = files[route.day] ?? files[landingRoute(route.period, today, daily.days, daily.windows).day] ?? null
  const navigable = useMemo(() => (route.period === 'ventana' ? navigableWindows(daily.windows) : navigableDays(daily.days)), [route.period, daily])
  const { previous, next } = file ? adjacentDays(navigable, file.day) : { previous: null, next: null }

  const switchPeriod = useCallback(
    (period: PeriodKind): void => {
      setPreferred(period)
      navigate(switchRoute(route, period, daily.days, daily.windows))
    },
    [setPreferred, navigate, route, daily],
  )

  return { route, file, previous, next, navigate, switchPeriod }
}
