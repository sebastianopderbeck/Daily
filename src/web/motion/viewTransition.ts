import type { NavigationDirection } from '../../domain/navigation'

const isFocusLost = (active: Element | null): boolean => !active || active === document.body || !active.isConnected || active.matches(':disabled')

const focusHeadingIfLost = (): void => {
  if (isFocusLost(document.activeElement)) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
}

const supportsTransitionTypes = (): boolean => typeof ViewTransition === 'function' && 'types' in ViewTransition.prototype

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
  if (supportsTransitionTypes()) document.startViewTransition({ update: apply, types: [direction] })
  else document.startViewTransition(apply)
}
