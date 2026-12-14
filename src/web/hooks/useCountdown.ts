import { useCallback, useEffect, useState } from 'react'
import { formatCountdown } from '../../domain/durations'

const TICK_MS = 1000

export const useCountdown = (seconds: number): { label: string; running: boolean; start: () => void } => {
  const [remaining, setRemaining] = useState(seconds)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return undefined
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), TICK_MS)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (remaining === 0) setRunning(false)
  }, [remaining])

  const start = useCallback((): void => {
    setRemaining(seconds)
    setRunning(true)
  }, [seconds])

  return { label: formatCountdown(remaining), running, start }
}
