import { useCallback, useRef, useState } from 'react'
import { ANSWERS_STORAGE_KEY, parseAnswers, serializeAnswers, withAnswer, type PendingAnswers } from '../../domain/pendingAnswers'
import { readStored, writeStored } from '../data/localStore'

export type SetAnswer = (key: string, value: string | null) => void

export const usePendingAnswers = (): [PendingAnswers, SetAnswer] => {
  const [answers, setAnswers] = useState<PendingAnswers>(() => parseAnswers(readStored(ANSWERS_STORAGE_KEY)))
  const latest = useRef(answers)

  const setAnswer = useCallback<SetAnswer>((key, value) => {
    const next = withAnswer(latest.current, key, value)
    latest.current = next
    writeStored(ANSWERS_STORAGE_KEY, serializeAnswers(next))
    setAnswers(next)
  }, [])

  return [answers, setAnswer]
}
