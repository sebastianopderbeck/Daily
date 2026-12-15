import type { WeekTopicRow, WeekTopicsTable } from '../../../domain/weekTopics'
import Card from '../../components/Card/Card'
import { MondayCell, PrCell } from '../Summary/TopicsTable'
import styles from './WeekTopicsCard.module.css'

interface WeekTopicsCardProps {
  table: WeekTopicsTable
}

interface DayMarksProps {
  days: WeekTopicRow['days']
}

interface DayMarkProps {
  label: string
  active: boolean
}

interface RestRowProps {
  text: string | null
}

const DayMark = ({ label, active }: DayMarkProps) => {
  if (!active) return <span className={styles.mark} title={label} aria-hidden="true" />
  return <span className={styles.markOn} title={label} role="img" aria-label={label} />
}

const DayMarks = ({ days }: DayMarksProps) => (
  <span className={styles.marks}>
    {days.map((day) => (
      <DayMark key={day.id} label={day.label} active={day.active} />
    ))}
  </span>
)

const RestRow = ({ text }: RestRowProps) => {
  if (!text) return null
  return (
    <tr className={styles.rest}>
      <td colSpan={6}>{text}</td>
    </tr>
  )
}

const TopicsBody = ({ table }: WeekTopicsCardProps) => {
  if (table.rows.length === 0) return <p className={styles.empty}>No hubo sesiones de trabajo esta semana</p>
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.colTopic}>
              Tema
            </th>
            <th scope="col">Días</th>
            <th scope="col" className={styles.numeric}>
              Tiempo
            </th>
            <th scope="col" className={styles.numeric}>
              Prompts
            </th>
            <th scope="col">PR</th>
            <th scope="col">Monday</th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.id} className={styles.row}>
              <th scope="row" className={styles.topic}>
                <a href={row.href} className={styles.topicLink}>
                  {row.name}
                </a>
                <div className={styles.branch}>{row.branch ? `${row.repoName} · ${row.branch}` : row.repoName}</div>
              </th>
              <td>
                <DayMarks days={row.days} />
              </td>
              <td className={styles.numeric}>{row.time}</td>
              <td className={styles.numeric}>{row.prompts}</td>
              <td>
                <PrCell prs={row.prs} />
              </td>
              <td>
                <MondayCell monday={row.monday} />
              </td>
            </tr>
          ))}
          <RestRow text={table.rest} />
        </tbody>
      </table>
    </div>
  )
}

const WeekTopicsCard = ({ table }: WeekTopicsCardProps) => (
  <Card title="Temas de la semana" description="Los que más tiempo llevaron, juntando todos los días" flush>
    <TopicsBody table={table} />
  </Card>
)

export default WeekTopicsCard
