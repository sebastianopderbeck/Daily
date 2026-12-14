import type { DayFile, DayKey } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import { longDayLabel, shortDayLabel } from '../../../domain/dayLabels'
import { formatLocalTime } from '../../../domain/timezone'
import Icon from '../../components/Icon/Icon'
import styles from './SummaryHeader.module.css'

interface SummaryHeaderProps {
  file: DayFile
  subtitle: string
  previousDay: DayKey | null
  nextDay: DayKey | null
  onlyWork: boolean
  onToggleOnlyWork: () => void
  onNavigate: (route: Route) => void
}

const SummaryHeader = ({ file, subtitle, previousDay, nextDay, onlyWork, onToggleOnlyWork, onNavigate }: SummaryHeaderProps) => (
  <header className={styles.header}>
    <div className={styles.titles}>
      <div className={styles.eyebrow}>
        <Icon name="schedule" size={18} />
        Daily de las 11:00 · generado {formatLocalTime(new Date(file.generatedAt))}
      </div>
      <h1 className={styles.title}>Qué hiciste el {longDayLabel(file.day)}</h1>
      <p className={styles.subtitle}>{subtitle}</p>
    </div>
    <div className={styles.actions}>
      <div className={styles.dayNav}>
        <button
          type="button"
          className={styles.navButton}
          aria-label="Día anterior"
          disabled={!previousDay}
          onClick={() => previousDay && onNavigate({ day: previousDay, view: 'resumen' })}
        >
          <Icon name="chevron_left" />
        </button>
        <span className={styles.dayLabel}>{shortDayLabel(file.day)}</span>
        <button
          type="button"
          className={styles.navButton}
          aria-label="Día siguiente"
          disabled={!nextDay}
          onClick={() => nextDay && onNavigate({ day: nextDay, view: 'resumen' })}
        >
          <Icon name="chevron_right" />
        </button>
      </div>
      <label className={styles.toggle}>
        <input type="checkbox" checked={onlyWork} onChange={onToggleOnlyWork} />
        Solo {file.workLabel}
      </label>
      <button type="button" className={styles.dailyButton} onClick={() => onNavigate({ day: file.day, view: 'daily' })}>
        <Icon name="play_arrow" />
        Modo daily
      </button>
    </div>
  </header>
)

export default SummaryHeader
