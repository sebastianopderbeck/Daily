import { useCallback, useEffect, useState } from 'react'
import type { DayKey } from '../../domain/types'
import { parseHash, routeToHash, type Route } from '../../domain/navigation'

const currentRoute = (defaultDay: DayKey): Route => parseHash(window.location.hash) ?? { day: defaultDay, view: 'resumen' }

export const useHashRoute = (defaultDay: DayKey): [Route, (route: Route) => void] => {
  const [route, setRoute] = useState<Route>(() => currentRoute(defaultDay))

  useEffect(() => {
    const onHashChange = (): void => setRoute(currentRoute(defaultDay))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [defaultDay])

  const navigate = useCallback((next: Route): void => {
    window.location.hash = routeToHash(next)
    setRoute(next)
  }, [])

  return [route, navigate]
}
