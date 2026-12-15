import type { DayKey, PeriodKind } from '../../../domain/types'
import type { TopicMonday, TopicPrChip, TopicRow } from '../../../domain/topicRows'
import { routeToHash } from '../../../domain/navigation'
import Card from '../../components/Card/Card'
import Chip from '../../components/Chip/Chip'
import Icon from '../../components/Icon/Icon'
import styles from './TopicsTable.module.css'

interface TopicsTableProps {
  period: PeriodKind
  day: DayKey
  emptyText: string
  rows: TopicRow[]
}

interface MondayCellProps {
  monday: TopicMonday
}

interface PrCellProps {
  prs: TopicPrChip[]
}

export const PrCell = ({ prs }: PrCellProps) => (
  <div className={styles.chips}>
    {prs.length === 0 && <Chip variant="neutral">Sin PR</Chip>}
    {prs.map((pr) => (
      <a key={pr.key} href={pr.url} target="_blank" rel="noreferrer" className={styles.chipLink}>
        <Chip variant={pr.variant}>{pr.label}</Chip>
      </a>
    ))}
  </div>
)

export const MondayCell = ({ monday }: MondayCellProps) => {
  if (monday.kind === 'none') return <span className={styles.muted}>—</span>
  if (monday.kind === 'missing') {
    return (
      <Chip variant="missing">
        <Icon name="link_off" size={14} />
        Sin item
      </Chip>
    )
  }
  return (
    <a href={monday.url} target="_blank" rel="noreferrer" className={styles.chipLink}>
      <Chip variant={monday.variant}>{monday.label}</Chip>
    </a>
  )
}

const TopicsBody = ({ period, day, emptyText, rows }: TopicsTableProps) => {
  if (rows.length === 0) return <p className={styles.empty}>{emptyText}</p>
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.colTopic}>
              Tema
            </th>
            <th scope="col">Horario</th>
            <th scope="col" className={styles.numeric}>
              Prompts
            </th>
            <th scope="col">PR</th>
            <th scope="col">Monday</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" className={styles.topic}>
                <a href={routeToHash({ period, day, view: 'tema', topicId: row.id })} className={styles.topicLink}>
                  {row.name}
                </a>
                <div className={styles.branch}>{row.branch ? `${row.repoName} · ${row.branch}` : row.repoName}</div>
              </th>
              <td className={styles.time}>{row.timeRange}</td>
              <td className={styles.numeric}>{row.prompts}</td>
              <td>
                <PrCell prs={row.prs} />
              </td>
              <td>
                <MondayCell monday={row.monday} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const TopicsTable = ({ period, day, emptyText, rows }: TopicsTableProps) => (
  <Card title="Por tema" description="Cada rama cruzada con su PR en GitHub y su item en Monday." flush>
    <TopicsBody period={period} day={day} emptyText={emptyText} rows={rows} />
  </Card>
)

export default TopicsTable
