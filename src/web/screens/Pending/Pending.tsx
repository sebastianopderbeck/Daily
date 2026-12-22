import { useId, useMemo } from 'react'
import clsx from 'clsx'
import type { PendingFile, RoutePeriod } from '../../../domain/types'
import { pendingInbox } from '../../../domain/pendingInbox'
import { entranceRowCount } from '../../../domain/rowsEntrance'
import { usePending } from '../../data/pendingContext'
import { usePendingAnswerFlow } from '../../hooks/usePendingAnswerFlow'
import { useRowsEntrance } from '../../hooks/useRowsEntrance'
import ErrorNote from '../../components/ErrorNote/ErrorNote'
import Icon from '../../components/Icon/Icon'
import StatTiles from '../Summary/StatTiles'
import PendingHeader from './PendingHeader'
import InboxCard from './InboxCard'
import ConfirmCard from './ConfirmCard'
import SourcesCard from './SourcesCard'
import layout from '../Summary/Summary.module.css'
import styles from './Pending.module.css'

interface PendingProps {
  file: PendingFile
  generatedAt: string
  onSwitchPeriod: (period: RoutePeriod) => void
}

const Pending = ({ file, generatedAt, onSwitchPeriod }: PendingProps) => {
  const { answers, setAnswer } = usePending()
  const inbox = useMemo(() => pendingInbox(file, answers, file.lastRun?.at ?? new Date(generatedAt)), [file, answers, generatedAt])
  const inboxTitleId = useId()
  const confirmTitleId = useId()
  const { answerRow, answerQuestion, announcement } = usePendingAnswerFlow(inbox, setAnswer, { inbox: inboxTitleId, confirm: confirmTitleId })
  const { entering, pageRef } = useRowsEntrance(entranceRowCount(inbox.groups))
  const header = <PendingHeader eyebrow={inbox.eyebrow} title={inbox.title} subtitle={inbox.subtitle} onSwitchPeriod={onSwitchPeriod} />
  const notice = inbox.notice && <ErrorNote message={inbox.notice.text} />
  const liveRegion = (
    <p className={styles.announcer} aria-live="polite">
      {announcement}
    </p>
  )

  if (inbox.emptyText) {
    return (
      <main className={layout.page}>
        <div className={layout.content}>
          {header}
          {notice}
          <div className={styles.empty}>
            <Icon name="event_busy" size={40} />
            <p className={styles.emptyMessage}>{inbox.emptyText}</p>
          </div>
        </div>
        {liveRegion}
      </main>
    )
  }

  const hasInbox = inbox.groups.length > 0
  const hasSide = inbox.questions.length > 0 || inbox.sources.length > 0

  return (
    <main ref={pageRef} className={layout.page} data-entrada={entering ? '' : undefined}>
      <div className={layout.content}>
        {header}
        {notice}
        <StatTiles tiles={inbox.tiles} />
        <div className={clsx(layout.columns, styles.columns)}>
          {hasInbox && (
            <div className={clsx(layout.main, styles.main)}>
              <InboxCard groups={inbox.groups} titleId={inboxTitleId} onAnswer={answerRow} />
            </div>
          )}
          {hasSide && (
            <div className={clsx(layout.side, styles.side)}>
              <ConfirmCard questions={inbox.questions} titleId={confirmTitleId} onAnswer={answerQuestion} />
              <SourcesCard sources={inbox.sources} />
            </div>
          )}
        </div>
      </div>
      {liveRegion}
    </main>
  )
}

export default Pending
