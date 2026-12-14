import { useCallback, useEffect, useState } from 'react'
import { parseHash, routeToHash, type Route } from '../../domain/navigation'

const currentRoute = (defaultRoute: Route): Route => parseHash(window.location.hash) ?? defaultRoute

export const useHashRoute = (defaultRoute: Route): [Route, (route: Route) => void] => {
  const [route, setRoute] = useState<Route>(() => currentRoute(defaultRoute))

  useEffect(() => {
    if (!parseHash(window.location.hash)) window.history.replaceState(null, '', routeToHash(defaultRoute))
    const onHashChange = (): void => setRoute(currentRoute(defaultRoute))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [defaultRoute])

  const navigate = useCallback((next: Route): void => {
    window.location.hash = routeToHash(next)
    setRoute(next)
  }, [])

  return [route, navigate]
}
