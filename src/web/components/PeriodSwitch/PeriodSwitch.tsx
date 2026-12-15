import clsx from 'clsx'
import type { RoutePeriod } from '../../../domain/types'
import { PERIOD_OPTIONS } from '../../../domain/periodLabels'
import styles from './PeriodSwitch.module.css'

interface PeriodSwitchProps {
  current: RoutePeriod
  onSwitch: (period: RoutePeriod) => void
}

const PeriodSwitch = ({ current, onSwitch }: PeriodSwitchProps) => (
  <div role="group" aria-label="Vista" className={styles.periodSwitch}>
    {PERIOD_OPTIONS.map(({ kind, label }) => (
      <button
        key={kind}
        type="button"
        aria-pressed={kind === current}
        className={clsx(styles.periodOption, { [styles.periodOptionActive]: kind === current })}
        onClick={() => onSwitch(kind)}
      >
        {label}
      </button>
    ))}
  </div>
)

export default PeriodSwitch
