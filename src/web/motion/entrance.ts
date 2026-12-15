const ENTRANCE = 'entrance'

export const startEntrance = (): void => {
  document.documentElement.dataset[ENTRANCE] = ''
}

export const endEntrance = (): void => {
  delete document.documentElement.dataset[ENTRANCE]
}

interface PlayingAnimation {
  finished: Promise<unknown>
}

const playingAnimations = (): PlayingAnimation[] => (typeof document.getAnimations === 'function' ? document.getAnimations() : [])

export const endEntranceWhenFinished = (animations: PlayingAnimation[] = playingAnimations()): Promise<void> =>
  Promise.allSettled(animations.map(({ finished }) => finished)).then(endEntrance)
