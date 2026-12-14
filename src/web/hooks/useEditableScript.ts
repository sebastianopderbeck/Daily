import { useCallback, useMemo, useState } from 'react'
import type { DailyScript, DayKey } from '../../domain/types'
import { scriptToText } from '../../domain/scriptText'

interface EditableScript {
  text: string
  isEdited: boolean
  setText: (text: string) => void
  reset: () => void
}

const storageKey = (day: DayKey): string => `daily:script:${day}`

const readStored = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const writeStored = (key: string, value: string | null): void => {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    return
  }
}

export const useEditableScript = (day: DayKey, script: DailyScript): EditableScript => {
  const original = useMemo(() => scriptToText(script), [script])
  const [stored, setStored] = useState<string | null>(() => readStored(storageKey(day)))

  const setText = useCallback(
    (text: string): void => {
      writeStored(storageKey(day), text)
      setStored(text)
    },
    [day],
  )

  const reset = useCallback((): void => {
    writeStored(storageKey(day), null)
    setStored(null)
  }, [day])

  return { text: stored ?? original, isEdited: stored !== null, setText, reset }
}
