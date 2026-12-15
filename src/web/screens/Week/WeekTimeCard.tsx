import clsx from 'clsx'
import type { DayBar, RepoLegendItem, WeekTimeChart } from '../../../domain/weekTime'
import Card from '../../components/Card/Card'
import { repoToneClass } from './repoTone'
import styles from './WeekTimeCard.module.css'

interface WeekTimeCardProps {
  chart: WeekTimeChart
}

interface LegendProps {
  items: RepoLegendItem[]
}

interface AverageLineProps {
  pct: number | null
  label: string | null
}

interface DayColumnProps {
  bar: DayBar
  order: number
}

const Legend = ({ items }: LegendProps) => (
  <>
    {items.map((item) => (
      <span key={item.repo} className={styles.legendItem}>
        <span className={clsx(styles.swatch, repoToneClass(item.tone))} />
        {item.repoName}
      </span>
    ))}
  </>
)

const AverageLine = ({ pct, label }: AverageLineProps) => {
  if (pct === null) return null
  return (
    <div className={styles.average} style={{ '--relleno': pct }}>
      <span className={styles.averageLabel}>{label}</span>
    </div>
  )
}

const DayColumn = ({ bar, order }: DayColumnProps) => (
  <li className={clsx(styles.day, { [styles.idle]: !bar.hasWork })} style={{ '--orden': order, '--relleno': bar.fillPct }}>
    <span className={styles.dayLabel}>{bar.label}</span>
    <span className={styles.column}>
      <span className={styles.total}>{bar.total}</span>
      <span className={styles.stack} aria-hidden="true">
        {bar.slices.map((slice) => (
          <span key={slice.repo} className={clsx(styles.slice, repoToneClass(slice.tone))} style={{ height: `${slice.pct}%` }} />
        ))}
      </span>
    </span>
  </li>
)

const WeekTimeCard = ({ chart }: WeekTimeCardProps) => (
  <Card title="Tiempo por día" aside={<Legend items={chart.legend} />}>
    <div className={styles.chart}>
      <div className={styles.plot}>
        <AverageLine pct={chart.averagePct} label={chart.averageLabel} />
      </div>
      <ol aria-label="Tiempo por día" className={styles.days}>
        {chart.bars.map((bar, index) => (
          <DayColumn key={bar.id} bar={bar} order={index} />
        ))}
      </ol>
    </div>
  </Card>
)

export default WeekTimeCard
