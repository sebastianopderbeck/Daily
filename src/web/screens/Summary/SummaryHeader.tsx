import type { DayFile, DayKey, RoutePeriod } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import { periodNavLabel, periodTitle, summaryEyebrow } from '../../../domain/periodLabels'
import Icon from '../../components/Icon/Icon'
import PeriodSwitch from '../../components/PeriodSwitch/PeriodSwitch'
import styles from './SummaryHeader.module.css'

interface SummaryHeaderProps {
  file: DayFile
  subtitle: string
  previousDay: DayKey | null
  nextDay: DayKey | null
  onlyWork: boolean
  onToggleOnlyWork: () => void
  onNavigate: (route: Route) => void
  onSwitchPeriod: (period: RoutePeriod) => void
}

const SummaryHeader = ({ file, subtitle, previousDay, nextDay, onlyWork, onToggleOnlyWork, onNavigate, onSwitchPeriod }: SummaryHeaderProps) => (
  <header className={styles.header}>
    <div className={styles.titles}>
      <div className={styles.eyebrow}>
        <Icon name="schedule" size={18} />
        {summaryEyebrow(file)}
      </div>
      <h1 className={styles.title} tabIndex={-1}>
        {periodTitle(file)}
      </h1>
      <p className={styles.subtitle}>{subtitle}</p>
    </div>
    <div className={styles.actions}>
      <PeriodSwitch current={file.kind} onSwitch={onSwitchPeriod} />
      <div className={styles.dayNav}>
        <button
          type="button"
          className={styles.navButton}
          aria-label="Día anterior"
          disabled={!previousDay}
          onClick={() => previousDay && onNavigate({ period: file.kind, day: previousDay, view: 'resumen' })}
        >
          <Icon name="chevron_left" />
        </button>
        <span className={styles.dayLabel}>{periodNavLabel(file)}</span>
        <button
          type="button"
          className={styles.navButton}
          aria-label="Día siguiente"
          disabled={!nextDay}
          onClick={() => nextDay && onNavigate({ period: file.kind, day: nextDay, view: 'resumen' })}
        >
          <Icon name="chevron_right" />
        </button>
      </div>
      <label className={styles.toggle}>
        <input type="checkbox" checked={onlyWork} onChange={onToggleOnlyWork} />
        Solo {file.workLabel}
      </label>
      <button type="button" className={styles.dailyButton} onClick={() => onNavigate({ period: file.kind, day: file.day, view: 'daily' })}>
        <Icon name="play_arrow" />
        Modo daily
      </button>
    </div>
  </header>
)

export default SummaryHeader
