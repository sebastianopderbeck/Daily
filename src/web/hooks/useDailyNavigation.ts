import { useCallback, useMemo } from 'react'
import type { DayFile, DayKey, RoutePeriod } from '../../domain/types'
import { dayKeyOf } from '../../domain/days'
import { navigableWeeks } from '../../domain/weeks'
import { adjacentDays, landingRoute, navigableDays, navigableWindows, switchRoute, type Route } from '../../domain/navigation'
import type { DailyData } from '../data/readDaily'
import { useHashRoute } from './useHashRoute'
import { useLandingOnce } from './useLandingOnce'
import { usePeriodPreference } from './usePeriodPreference'

interface DailyNavigation {
  route: Route
  file: DayFile | null
  previous: DayKey | null
  next: DayKey | null
  navigate: (route: Route) => void
  switchPeriod: (period: RoutePeriod) => void
}

export const useDailyNavigation = (daily: DailyData): DailyNavigation => {
  const [preferred, setPreferred] = usePeriodPreference()
  const today = dayKeyOf(new Date(daily.generatedAt))
  const landingPeriod = useLandingOnce(daily)
  const initialPeriod = landingPeriod ?? preferred
  const landing = useMemo(() => landingRoute(initialPeriod, today, daily.days, daily.windows), [initialPeriod, today, daily])
  const [route, navigate] = useHashRoute(landing)
  const files = route.period === 'ventana' ? daily.windows : daily.days
  const file =
    route.period === 'semana' || route.period === 'pendientes'
      ? null
      : (files[route.day] ?? files[landingRoute(route.period, today, daily.days, daily.windows).day] ?? null)
  const navigable = useMemo(() => {
    if (route.period === 'pendientes') return []
    if (route.period === 'semana') return navigableWeeks(daily.days)
    return route.period === 'ventana' ? navigableWindows(daily.windows) : navigableDays(daily.days)
  }, [route.period, daily])
  const currentDay = file?.day ?? (route.period === 'semana' ? route.day : null)
  const { previous, next } = currentDay ? adjacentDays(navigable, currentDay) : { previous: null, next: null }

  const switchPeriod = useCallback(
    (period: RoutePeriod): void => {
      if (period === 'dia' || period === 'ventana') setPreferred(period)
      navigate(switchRoute(route, period, daily.days, daily.windows))
    },
    [setPreferred, navigate, route, daily],
  )

  return { route, file, previous, next, navigate, switchPeriod }
}
