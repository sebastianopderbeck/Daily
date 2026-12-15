import clsx from 'clsx'
import type { DayKey, RoutePeriod } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import type { WeekHeader as WeekHeaderTexts } from '../../../domain/weekHeader'
import Icon from '../../components/Icon/Icon'
import PeriodSwitch from '../../components/PeriodSwitch/PeriodSwitch'
import base from '../Summary/SummaryHeader.module.css'
import styles from './WeekHeader.module.css'

interface WeekHeaderProps {
  header: WeekHeaderTexts
  workLabel: string
  previousWeek: DayKey | null
  nextWeek: DayKey | null
  onlyWork: boolean
  onToggleOnlyWork: () => void
  onNavigate: (route: Route) => void
  onSwitchPeriod: (period: RoutePeriod) => void
}

const WeekHeader = ({ header, workLabel, previousWeek, nextWeek, onlyWork, onToggleOnlyWork, onNavigate, onSwitchPeriod }: WeekHeaderProps) => (
  <header className={base.header}>
    <div className={base.titles}>
      <div className={base.eyebrow}>
        <Icon name="schedule" size={18} />
        {header.eyebrow}
      </div>
      <h1 className={base.title} tabIndex={-1}>
        {header.title}
      </h1>
      {header.subtitle && <p className={base.subtitle}>{header.subtitle}</p>}
    </div>
    <div className={base.actions}>
      <PeriodSwitch current="semana" onSwitch={onSwitchPeriod} />
      <div className={base.dayNav}>
        <button
          type="button"
          className={base.navButton}
          aria-label="Semana anterior"
          disabled={!previousWeek}
          onClick={() => previousWeek && onNavigate({ period: 'semana', day: previousWeek, view: 'resumen' })}
        >
          <Icon name="chevron_left" />
        </button>
        <span className={clsx(base.dayLabel, styles.weekLabel)}>{header.navLabel}</span>
        <button
          type="button"
          className={base.navButton}
          aria-label="Semana siguiente"
          disabled={!nextWeek}
          onClick={() => nextWeek && onNavigate({ period: 'semana', day: nextWeek, view: 'resumen' })}
        >
          <Icon name="chevron_right" />
        </button>
      </div>
      <label className={base.toggle}>
        <input type="checkbox" checked={onlyWork} onChange={onToggleOnlyWork} />
        Solo {workLabel}
      </label>
    </div>
  </header>
)

export default WeekHeader
