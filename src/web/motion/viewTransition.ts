import type { NavigationDirection } from '../../domain/navigation'

const isFocusLost = (active: Element | null): boolean => !active || active === document.body || !active.isConnected || active.matches(':disabled')

const focusHeadingIfLost = (): void => {
  if (isFocusLost(document.activeElement)) document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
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
  document.startViewTransition({ update: apply, types: [direction] })
}
