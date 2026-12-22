import { useCallback, useId, useState } from 'react'
import clsx from 'clsx'
import type { InboxGroup, InboxRow as InboxRowModel } from '../../../domain/pendingInbox'
import { groupHeading, groupToggleLabel } from '../../../domain/pendingLabels'
import { inboxGroupVariant } from '../../../domain/statusVariant'
import Card from '../../components/Card/Card'
import type { PendingAction } from '../../hooks/usePendingAnswerFlow'
import InboxRow from './InboxRow'
import styles from './InboxCard.module.css'

interface InboxCardProps {
  groups: InboxGroup[]
  titleId: string
  onAnswer: PendingAction
}

interface GroupProps {
  group: InboxGroup
  onAnswer: PendingAction
}

interface RowListProps {
  rows: InboxRowModel[]
  onAnswer: PendingAction
  labelledBy?: string
  label?: string
  revealed?: boolean
}

const RowList = ({ rows, onAnswer, labelledBy, label, revealed = false }: RowListProps) => (
  <ul className={clsx(styles.rows, { [styles.revealed]: revealed })} aria-labelledby={labelledBy} aria-label={label}>
    {rows.map((row) => (
      <InboxRow key={row.permalink} {...row} onAnswer={onAnswer} />
    ))}
  </ul>
)

const StateGroup = ({ group, onAnswer }: GroupProps) => {
  const headingId = useId()
  const variant = inboxGroupVariant(group.id)
  return (
    <>
      <h3 id={headingId} className={styles.groupLabel} data-grupo={group.id} tabIndex={-1}>
        <span className={clsx(styles.dot, { [styles.dotMissing]: variant === 'missing', [styles.dotProgress]: variant === 'progress' })} />
        {groupHeading(group)}
      </h3>
      <RowList rows={group.rows} onAnswer={onAnswer} labelledBy={headingId} />
    </>
  )
}

const CollapsibleGroup = ({ group, onAnswer }: GroupProps) => {
  const [open, setOpen] = useState(false)
  const toggle = useCallback(() => setOpen((value) => !value), [])
  return (
    <div className={styles.collapsible}>
      <button type="button" className={styles.more} aria-expanded={open} onClick={toggle} data-grupo={group.id}>
        {groupToggleLabel(group, open)}
      </button>
      {open && <RowList rows={group.rows} onAnswer={onAnswer} label={groupHeading(group)} revealed />}
    </div>
  )
}

const GroupBlock = ({ group, onAnswer }: GroupProps) => {
  if (group.collapsible) return <CollapsibleGroup group={group} onAnswer={onAnswer} />
  return <StateGroup group={group} onAnswer={onAnswer} />
}

const InboxCard = ({ groups, titleId, onAnswer }: InboxCardProps) => (
  <Card title="Lo que surgió en Slack" description="Cada pedido, cruzado con tus sesiones, commits, PRs y Monday." focusableTitleId={titleId}>
    {groups.map((group) => (
      <GroupBlock key={group.id} group={group} onAnswer={onAnswer} />
    ))}
  </Card>
)

export default InboxCard
