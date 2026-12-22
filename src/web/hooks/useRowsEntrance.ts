import { useEffect, useRef, useState } from 'react'
import { entranceFallbackMs } from '../../domain/rowsEntrance'

const ROW_SELECTOR = '[data-pedido]'

interface RowsEntrance {
  entering: boolean
  pageRef: (page: HTMLElement | null) => void
}

export const useRowsEntrance = (rowCount: number): RowsEntrance => {
  const [entering, setEntering] = useState(true)
  const [page, setPage] = useState<HTMLElement | null>(null)
  const rowsLeft = useRef(rowCount)
  const fallbackMs = useRef(entranceFallbackMs(rowCount))

  useEffect(() => {
    if (!entering) return undefined
    const timer = window.setTimeout(() => setEntering(false), fallbackMs.current)
    return () => window.clearTimeout(timer)
  }, [entering])

  useEffect(() => {
    if (!page || !entering) return undefined
    const onRowEntered = ({ target }: Event): void => {
      if (!(target instanceof Element) || !target.matches(ROW_SELECTOR)) return
      rowsLeft.current -= 1
      if (rowsLeft.current <= 0) setEntering(false)
    }
    page.addEventListener('animationend', onRowEntered)
    return () => page.removeEventListener('animationend', onRowEntered)
  }, [page, entering])

  return { entering, pageRef: setPage }
}
