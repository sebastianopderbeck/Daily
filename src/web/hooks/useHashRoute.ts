import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { navigationDirection, parseHash, routeToHash, type Route } from '../../domain/navigation'
import { runViewTransition } from '../motion/viewTransition'

const currentRoute = (defaultRoute: Route): Route => parseHash(window.location.hash) ?? defaultRoute

export const useHashRoute = (defaultRoute: Route): [Route, (route: Route) => void] => {
  const [route, setRoute] = useState<Route>(() => currentRoute(defaultRoute))
  const shownRoute = useRef(route)

  const show = useCallback((next: Route): void => {
    const direction = navigationDirection(shownRoute.current, next)
    shownRoute.current = next
    runViewTransition(direction, () => {
      flushSync(() => setRoute(next))
      window.scrollTo(0, 0)
    })
  }, [])

  useEffect(() => {
    if (!parseHash(window.location.hash)) window.history.replaceState(null, '', routeToHash(defaultRoute))
    const onHashChange = (): void => {
      const next = currentRoute(defaultRoute)
      if (routeToHash(next) !== routeToHash(shownRoute.current)) show(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [defaultRoute, show])

  const navigate = useCallback(
    (next: Route): void => {
      window.location.hash = routeToHash(next)
      show(next)
    },
    [show],
  )

  return [route, navigate]
}
