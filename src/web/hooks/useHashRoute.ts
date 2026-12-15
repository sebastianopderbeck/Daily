import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { navigationDirection, parseHash, returnsToSummary, routeToHash, type Route } from '../../domain/navigation'
import { runViewTransition } from '../motion/viewTransition'

const currentRoute = (defaultRoute: Route): Route => parseHash(window.location.hash) ?? defaultRoute

export const useHashRoute = (defaultRoute: Route): [Route, (route: Route) => void] => {
  const [route, setRoute] = useState<Route>(() => currentRoute(defaultRoute))
  const shownRoute = useRef(route)
  const scrollPositions = useRef(new Map<string, number>())

  const show = useCallback((next: Route): void => {
    const from = shownRoute.current
    if (routeToHash(next) === routeToHash(from)) return
    scrollPositions.current.set(routeToHash(from), window.scrollY)
    shownRoute.current = next
    const top = returnsToSummary(from, next) ? (scrollPositions.current.get(routeToHash(next)) ?? 0) : 0
    runViewTransition(navigationDirection(from, next), () => {
      flushSync(() => setRoute(next))
      window.scrollTo(0, top)
    })
  }, [])

  useEffect(() => {
    if (!parseHash(window.location.hash)) window.history.replaceState(null, '', routeToHash(defaultRoute))
    const onHashChange = (): void => {
      show(currentRoute(defaultRoute))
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
