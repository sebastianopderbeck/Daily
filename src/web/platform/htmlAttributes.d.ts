import 'react'

declare module 'react' {
  interface HTMLAttributes<T> {
    popover?: 'hint' | 'auto' | 'manual'
    interestfor?: string
  }

  interface ButtonHTMLAttributes<T> {
    popovertarget?: string
    popovertargetaction?: 'show' | 'hide' | 'toggle'
  }
}
