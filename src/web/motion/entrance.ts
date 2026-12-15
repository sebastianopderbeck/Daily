const ENTRANCE = 'entrance'

export const startEntrance = (): void => {
  document.documentElement.dataset[ENTRANCE] = ''
}

export const endEntrance = (): void => {
  delete document.documentElement.dataset[ENTRANCE]
}
