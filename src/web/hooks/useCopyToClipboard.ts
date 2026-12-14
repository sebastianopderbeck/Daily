import { useCallback, useEffect, useState } from 'react'

const COPIED_FEEDBACK_MS = 2000

export const useCopyToClipboard = (): { copied: boolean; copy: (text: string) => Promise<void> } => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return undefined
    const timer = window.setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copy = useCallback(async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }, [])

  return { copied, copy }
}
