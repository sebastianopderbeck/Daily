import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { PendingFile } from '../../domain/types'
import type { PendingAnswers } from '../../domain/pendingAnswers'
import { pendingBadge } from '../../domain/pendingInbox'
import { usePendingAnswers } from '../hooks/usePendingAnswers'

interface PendingState {
  file: PendingFile | null
  answers: PendingAnswers
  setAnswer: (key: string, value: string | null) => void
}

interface PendingValue extends PendingState {
  badge: number
}

interface PendingProviderProps {
  file: PendingFile | null
  children: ReactNode
}

const PendingContext = createContext<PendingState>({ file: null, answers: {}, setAnswer: () => undefined })

export const PendingProvider = ({ file, children }: PendingProviderProps) => {
  const [answers, setAnswer] = usePendingAnswers()
  const value = useMemo<PendingState>(() => ({ file, answers, setAnswer }), [file, answers, setAnswer])
  return <PendingContext.Provider value={value}>{children}</PendingContext.Provider>
}

export const usePending = (): PendingValue => {
  const { file, answers, setAnswer } = useContext(PendingContext)
  const badge = useMemo(() => pendingBadge(file, answers), [file, answers])
  return { file, answers, setAnswer, badge }
}
