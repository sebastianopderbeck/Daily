import { useEffect, useState, type RefObject } from 'react'

const opensPopover = (event: Event): boolean => 'newState' in event && event.newState === 'open'

export const usePopoverOpen = (ref: RefObject<HTMLElement>): boolean => {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const popover = ref.current
    if (!popover) return
    const sync = (event: Event): void => setIsOpen(opensPopover(event))
    popover.addEventListener('toggle', sync)
    return () => popover.removeEventListener('toggle', sync)
  }, [ref])

  return isOpen
}
