import clsx from 'clsx'
import type { MondayItem } from '../../../domain/types'
import type { MondayPanel as MondayPanelData } from '../../../domain/mondayPanel'
import { mondayVariant, type StatusVariant } from '../../../domain/statusVariant'
import Card from '../../components/Card/Card'
import Chip from '../../components/Chip/Chip'
import ErrorNote from '../../components/ErrorNote/ErrorNote'
import Icon from '../../components/Icon/Icon'
import SectionLabel from '../../components/SectionLabel/SectionLabel'
import styles from './MondayPanel.module.css'

interface MondayPanelProps {
  panel: MondayPanelData
  error: string | null
}

interface BoardLinkProps {
  url: string | null
}

interface MissingNoteProps {
  text: string | null
  boardUrl: string | null
}

interface ItemSectionProps {
  label: string
  items: MondayItem[]
}

interface ItemListProps {
  items: MondayItem[]
}

const segmentClasses = (variant: StatusVariant): string =>
  clsx(styles.segment, {
    [styles.progress]: variant === 'progress',
    [styles.review]: variant === 'review',
    [styles.neutral]: variant === 'neutral' || variant === 'missing' || variant === 'merged',
    [styles.done]: variant === 'done',
  })

const ItemList = ({ items }: ItemListProps) => (
  <ul className={styles.list}>
    {items.map((item) => (
      <li key={item.id} className={styles.item}>
        <a href={item.url} target="_blank" rel="noreferrer" className={styles.name}>
          {item.name}
        </a>
        <Chip variant={mondayVariant(item.status)}>{item.status}</Chip>
      </li>
    ))}
  </ul>
)

const ItemSection = ({ label, items }: ItemSectionProps) => {
  if (items.length === 0) return null
  return (
    <>
      <SectionLabel>{label}</SectionLabel>
      <ItemList items={items} />
    </>
  )
}

const PanelBody = ({ panel, error }: MondayPanelProps) => {
  if (error) return <ErrorNote message={`Monday no respondió: ${error}`} />
  if (panel.segments.length === 0) return <p className={styles.empty}>No tenés items en el sprint</p>
  return (
    <>
      <div className={styles.bar}>
        {panel.segments.map((segment) => (
          <div key={segment.status} className={segmentClasses(segment.variant)} style={{ width: `${segment.pct}%` }} />
        ))}
      </div>
      <div className={styles.legend}>
        {panel.segments.map((segment) => (
          <span key={segment.status}>
            {segment.status} {segment.count}
          </span>
        ))}
      </div>
      <ItemSection label="Para hoy" items={panel.today} />
      <ItemSection label="Lo que sigue" items={panel.next} />
    </>
  )
}

const BoardLink = ({ url }: BoardLinkProps) => {
  if (!url) return null
  return (
    <div>
      <a href={url} target="_blank" rel="noreferrer" className={styles.missingLink}>
        Abrir el tablero
      </a>
    </div>
  )
}

const MissingNote = ({ text, boardUrl }: MissingNoteProps) => {
  if (!text) return null
  return (
    <div className={styles.missing}>
      <Icon name="link_off" size={18} />
      <div>
        {text}
        <BoardLink url={boardUrl} />
      </div>
    </div>
  )
}

const MondayPanel = ({ panel, error }: MondayPanelProps) => (
  <Card title="Monday" icon="view_kanban" aside={panel.group}>
    <PanelBody panel={panel} error={error} />
    <MissingNote text={panel.missingText} boardUrl={panel.boardUrl} />
  </Card>
)

export default MondayPanel
