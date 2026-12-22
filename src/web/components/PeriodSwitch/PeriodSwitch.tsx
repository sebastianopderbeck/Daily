import clsx from 'clsx'
import type { RoutePeriod } from '../../../domain/types'
import { periodOptions } from '../../../domain/periodLabels'
import { usePending } from '../../data/pendingContext'
import styles from './PeriodSwitch.module.css'

interface PeriodSwitchProps {
  current: RoutePeriod
  onSwitch: (period: RoutePeriod) => void
}

const PeriodSwitch = ({ current, onSwitch }: PeriodSwitchProps) => {
  const { file, badge } = usePending()
  return (
    <div role="group" aria-label="Vista" className={styles.periodSwitch}>
      {periodOptions(file !== null).map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={kind === current}
          className={clsx(styles.periodOption, { [styles.periodOptionActive]: kind === current })}
          onClick={() => onSwitch(kind)}
        >
          {label}
          {kind === 'pendientes' && badge > 0 && (
            <>
              <span key={badge} aria-hidden="true" className={styles.periodBadge}>
                {badge}
              </span>{' '}
              <span className={styles.visuallyHidden}>{`${badge} sin empezar`}</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}

export default PeriodSwitch
