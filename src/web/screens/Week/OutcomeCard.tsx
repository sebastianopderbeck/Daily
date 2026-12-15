import clsx from 'clsx'
import type { OutcomeId, OutcomeRow } from '../../../domain/weekOutcome'
import Card from '../../components/Card/Card'
import ShareRow from './ShareRow'
import styles from './ShareBars.module.css'

interface OutcomeCardProps {
  rows: OutcomeRow[]
}

const outcomeTone = (id: OutcomeId): string =>
  clsx({
    [styles.mergeado]: id === 'mergeado',
    [styles.abierto]: id === 'abierto',
    [styles.sinPr]: id === 'sin-pr',
  })

const OutcomeRows = ({ rows }: OutcomeCardProps) => {
  if (rows.length === 0) return <p className={styles.empty}>No hubo sesiones de trabajo esta semana</p>
  return (
    <ul className={styles.rows}>
      {rows.map((row) => (
        <ShareRow key={row.id} name={row.label} time={row.time} pct={row.pct} pctLabel={row.pctLabel} tone={outcomeTone(row.id)} />
      ))}
    </ul>
  )
}

const OutcomeCard = ({ rows }: OutcomeCardProps) => (
  <Card title="Qué salió de ese tiempo" description="Según dónde terminó cada tema">
    <OutcomeRows rows={rows} />
  </Card>
)

export default OutcomeCard
