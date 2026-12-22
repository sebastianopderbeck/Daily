import { useCallback, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import type { PendingInbox } from '../../domain/pendingInbox'
import { questionNeighbours, rowNeighbours } from '../../domain/inboxNeighbours'
import { answerAnnouncement } from '../../domain/pendingLabels'
import { questionFocusTarget, rowFocusTarget } from '../motion/answerFocus'
import { runRegroupTransition, type FocusTarget } from '../motion/viewTransition'
import type { SetAnswer } from './usePendingAnswers'

export type PendingAction = (permalink: string, key: string, value: string | null) => void

interface AnswerFlowTitles {
  inbox: string
  confirm: string
}

interface LastAnswer {
  permalink: string
  before: PendingInbox
}

interface PendingAnswerFlow {
  answerRow: PendingAction
  answerQuestion: PendingAction
  announcement: string
}

export const usePendingAnswerFlow = (
  inbox: PendingInbox,
  setAnswer: SetAnswer,
  { inbox: inboxTitleId, confirm: confirmTitleId }: AnswerFlowTitles,
): PendingAnswerFlow => {
  const [lastAnswer, setLastAnswer] = useState<LastAnswer | null>(null)

  const answer = useCallback(
    (permalink: string, key: string, value: string | null, focusTarget: FocusTarget): void =>
      runRegroupTransition(
        () =>
          flushSync(() => {
            setAnswer(key, value)
            setLastAnswer({ permalink, before: inbox })
          }),
        focusTarget,
      ),
    [inbox, setAnswer],
  )

  const answerRow = useCallback<PendingAction>(
    (permalink, key, value) => answer(permalink, key, value, rowFocusTarget(permalink, rowNeighbours(inbox.groups, permalink), inboxTitleId)),
    [answer, inbox.groups, inboxTitleId],
  )

  const answerQuestion = useCallback<PendingAction>(
    (permalink, key, value) => answer(permalink, key, value, questionFocusTarget(questionNeighbours(inbox.questions, key), [confirmTitleId, inboxTitleId])),
    [answer, inbox.questions, confirmTitleId, inboxTitleId],
  )

  const announcement = useMemo(() => (lastAnswer ? (answerAnnouncement(lastAnswer.before, inbox, lastAnswer.permalink) ?? '') : ''), [lastAnswer, inbox])

  return { answerRow, answerQuestion, announcement }
}
