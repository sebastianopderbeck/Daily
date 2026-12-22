import type { NavigationDirection } from '../../domain/navigation'
import { endEntrance } from './entrance'

const isFocusLost = (active: Element | null): boolean => !active || active === document.body || !active.isConnected || active.matches(':disabled')

const focusHeadingIfLost = (): void => {
  if (isFocusLost(document.activeElement)) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
}

const supportsTransitionTypes = (): boolean => typeof ViewTransition === 'function' && 'types' in ViewTransition.prototype

const INTERACTIVE_CONTROLS = 'a[href], button, input, select, textarea, label, summary'

const passClicksThrough = (transition: ViewTransition): void => {
  const root = document.documentElement
  const forward = (event: MouseEvent): void => {
    if (event.target !== root) return
    transition.skipTransition()
    document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>(INTERACTIVE_CONTROLS)?.click()
  }
  const stop = (): void => root.removeEventListener('click', forward)
  root.addEventListener('click', forward)
  transition.finished.then(stop, stop)
}

type TransitionType = NavigationDirection | 'reubica'

export type FocusTarget = () => HTMLElement | null

const focusTargetOrHeading = (focusTarget?: FocusTarget) => (): void => {
  const target = focusTarget?.() ?? null
  if (target) target.focus({ preventScroll: true })
  else focusHeadingIfLost()
}

const runTypedTransition = (type: TransitionType, update: () => void, settleFocus: () => void): void => {
  endEntrance()
  const apply = (): void => {
    update()
    settleFocus()
  }
  if (typeof document.startViewTransition !== 'function') {
    apply()
    return
  }
  passClicksThrough(supportsTransitionTypes() ? document.startViewTransition({ update: apply, types: [type] }) : document.startViewTransition(apply))
}

export const runViewTransition = (direction: NavigationDirection, update: () => void): void => runTypedTransition(direction, update, focusHeadingIfLost)

export const runRegroupTransition = (update: () => void, focusTarget?: FocusTarget): void =>
  runTypedTransition('reubica', update, focusTargetOrHeading(focusTarget))
