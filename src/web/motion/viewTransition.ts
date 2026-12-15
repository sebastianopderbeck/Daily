import type { NavigationDirection } from '../../domain/navigation'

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

export const endEntrance = (): void => {
  delete document.documentElement.dataset.entrance
}

export const runViewTransition = (direction: NavigationDirection, update: () => void): void => {
  endEntrance()
  const apply = (): void => {
    update()
    focusHeadingIfLost()
  }
  if (typeof document.startViewTransition !== 'function') {
    apply()
    return
  }
  passClicksThrough(supportsTransitionTypes() ? document.startViewTransition({ update: apply, types: [direction] }) : document.startViewTransition(apply))
}
