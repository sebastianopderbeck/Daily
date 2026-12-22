import type { RequestPlace } from './types'

export const placeLabel = (place: RequestPlace): string => {
  switch (place.kind) {
    case 'canal':
      return `#${place.channel}`
    case 'hilo':
      return `Hilo en #${place.channel}`
    case 'dm':
      return `DM con ${place.person}`
  }
}

export const sourceLabel = (place: RequestPlace): string => (place.kind === 'dm' ? 'Mensajes directos' : `#${place.channel}`)
