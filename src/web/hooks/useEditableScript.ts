import { useCallback, useMemo, useState } from 'react'
import type { DailyScript } from '../../domain/types'
import { scriptToText } from '../../domain/scriptText'
import { readStored, writeStored } from '../data/localStore'

interface EditableScript {
  text: string
  isEdited: boolean
  setText: (text: string) => void
  reset: () => void
}

export const useEditableScript = (storageKey: string, script: DailyScript): EditableScript => {
  const original = useMemo(() => scriptToText(script), [script])
  const [stored, setStored] = useState<string | null>(() => readStored(storageKey))

  const setText = useCallback(
    (text: string): void => {
      writeStored(storageKey, text)
      setStored(text)
    },
    [storageKey],
  )

  const reset = useCallback((): void => {
    writeStored(storageKey, null)
    setStored(null)
  }, [storageKey])

  return { text: stored ?? original, isEdited: stored !== null, setText, reset }
}
