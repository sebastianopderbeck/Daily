import 'react'

declare module 'react' {
  interface CSSProperties {
    '--relleno'?: number
    '--orden'?: number
    '--nombre-transicion'?: string
  }
}
