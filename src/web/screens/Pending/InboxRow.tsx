import { useId } from 'react'
import clsx from 'clsx'
import type { InboxEvidence, InboxRow as InboxRowModel } from '../../../domain/pendingInbox'
import { CLOSE_OPTIONS } from '../../../domain/pendingAnswers'
import { requestKindVariant } from '../../../domain/statusVariant'
import Chip from '../../components/Chip/Chip'
import Icon from '../../components/Icon/Icon'
import type { PendingAction } from '../../hooks/usePendingAnswerFlow'
import styles from './InboxRow.module.css'

interface InboxRowProps extends InboxRowModel {
  onAnswer: PendingAction
}

interface EvidencePillProps {
  source: InboxEvidence['source']
  text: string
}

interface CloseButtonsProps {
  permalink: string
  closeKey: string
  onAnswer: PendingAction
}

interface RowMarkProps {
  permalink: string
  mark: string
  undoKey: string | null
  onAnswer: PendingAction
}

const EvidencePill = ({ source, text }: EvidencePillProps) => {
  if (!source) return <li className={styles.pill}>{text}</li>
  return (
    <li className={styles.pill}>
      <strong className={styles.source}>{source}</strong> {text}
    </li>
  )
}

const CloseButtons = ({ permalink, closeKey, onAnswer }: CloseButtonsProps) => (
  <div className={styles.buttons}>
    {CLOSE_OPTIONS.map(({ label, value }) => (
      <button key={value} type="button" className={styles.button} onClick={() => onAnswer(permalink, closeKey, value)}>
        {label}
      </button>
    ))}
  </div>
)

const RowMark = ({ permalink, mark, undoKey, onAnswer }: RowMarkProps) => (
  <div className={styles.mark}>
    {mark}
    {undoKey && (
      <button type="button" className={styles.undo} onClick={() => onAnswer(permalink, undoKey, null)}>
        Deshacer
      </button>
    )}
  </div>
)

const InboxRow = ({
  permalink,
  transitionName,
  kind,
  kindLabel,
  title,
  quote,
  where,
  author,
  when,
  isOld,
  evidence,
  doubtful,
  mark,
  undoKey,
  closeKey,
  canClose,
  onAnswer,
}: InboxRowProps) => {
  const titleId = useId()
  return (
    <li className={styles.row} style={{ '--nombre-transicion': transitionName }} aria-labelledby={titleId} data-pedido={permalink} tabIndex={-1}>
      <div className={styles.body}>
        <div className={styles.title}>
          <Chip variant={requestKindVariant(kind)}>{kindLabel}</Chip>
          <span id={titleId}>{title}</span>
          {doubtful && <Chip variant="review">¿Ya está?</Chip>}
        </div>
        {quote && <q className={styles.quote}>{quote}</q>}
        <div className={styles.meta}>
          {where} · {author && <>{author} · </>}
          <span className={clsx(styles.when, { [styles.old]: isOld })}>{when}</span>
        </div>
        <ul className={styles.evidence}>
          {evidence.map(({ key, source, text }) => (
            <EvidencePill key={key} source={source} text={text} />
          ))}
        </ul>
      </div>
      <div className={styles.side}>
        <a href={permalink} target="_blank" rel="noreferrer" className={styles.link}>
          Abrir en Slack
          <Icon name="open_in_new" size={14} />
        </a>
        {canClose && <CloseButtons permalink={permalink} closeKey={closeKey} onAnswer={onAnswer} />}
        {mark && <RowMark permalink={permalink} mark={mark} undoKey={undoKey} onAnswer={onAnswer} />}
      </div>
    </li>
  )
}

export default InboxRow
