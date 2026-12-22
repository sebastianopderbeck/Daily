import type { PendingInbox } from '../../../domain/pendingInbox'
import Card from '../../components/Card/Card'
import styles from './SourcesCard.module.css'

interface SourcesCardProps {
  sources: PendingInbox['sources']
}

const SourcesCard = ({ sources }: SourcesCardProps) => {
  if (sources.length === 0) return null
  return (
    <Card title="De dónde vino" description="Lo que sigue sin empezar.">
      <ul className={styles.sources}>
        {sources.map(({ label, count }) => (
          <li key={label} className={styles.source}>
            <span>{label}</span>
            <span className={styles.count}>{count}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default SourcesCard
