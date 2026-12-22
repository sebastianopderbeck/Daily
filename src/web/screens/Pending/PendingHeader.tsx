import type { RoutePeriod } from '../../../domain/types'
import Icon from '../../components/Icon/Icon'
import PeriodSwitch from '../../components/PeriodSwitch/PeriodSwitch'
import styles from '../Summary/SummaryHeader.module.css'

interface PendingHeaderProps {
  eyebrow: string
  title: string
  subtitle: string
  onSwitchPeriod: (period: RoutePeriod) => void
}

const PendingHeader = ({ eyebrow, title, subtitle, onSwitchPeriod }: PendingHeaderProps) => (
  <header className={styles.header}>
    <div className={styles.titles}>
      <div className={styles.eyebrow}>
        <Icon name="schedule" size={18} />
        {eyebrow}
      </div>
      <h1 className={styles.title} tabIndex={-1}>
        {title}
      </h1>
      <p className={styles.subtitle}>{subtitle}</p>
    </div>
    <div className={styles.actions}>
      <PeriodSwitch current="pendientes" onSwitch={onSwitchPeriod} />
    </div>
  </header>
)

export default PendingHeader
