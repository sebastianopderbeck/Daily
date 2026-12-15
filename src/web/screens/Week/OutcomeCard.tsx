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

const OutcomeCard = ({ rows }: OutcomeCardProps) => (
  <Card title="Qué salió de ese tiempo" description="Según dónde terminó cada tema">
    <ul className={styles.rows}>
      {rows.map((row) => (
        <ShareRow key={row.id} name={row.label} time={row.time} pct={row.pct} pctLabel={row.pctLabel} tone={outcomeTone(row.id)} />
      ))}
    </ul>
  </Card>
)

export default OutcomeCard
