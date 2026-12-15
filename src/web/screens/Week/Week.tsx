import { useCallback, useMemo, useState } from 'react'
import clsx from 'clsx'
import type { DayKey, RoutePeriod } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import { emptyWeek, weekSummary } from '../../../domain/weekSummary'
import type { DailyData } from '../../data/readDaily'
import Icon from '../../components/Icon/Icon'
import StatTiles from '../Summary/StatTiles'
import WeekHeader from './WeekHeader'
import WeekTimeCard from './WeekTimeCard'
import RepoSharesCard from './RepoSharesCard'
import OutcomeCard from './OutcomeCard'
import WeekTopicsCard from './WeekTopicsCard'
import MergedPrsCard from './MergedPrsCard'
import OpenPrsCard from './OpenPrsCard'
import MondayMovesCard from './MondayMovesCard'
import layout from '../Summary/Summary.module.css'
import styles from './Week.module.css'

interface WeekProps {
  daily: DailyData
  weekStart: DayKey
  previousWeek: DayKey | null
  nextWeek: DayKey | null
  onNavigate: (route: Route) => void
  onSwitchPeriod: (period: RoutePeriod) => void
}

const Week = ({ daily, weekStart, previousWeek, nextWeek, onNavigate, onSwitchPeriod }: WeekProps) => {
  const [showOthers, setShowOthers] = useState(false)
  const toggleOthers = useCallback(() => setShowOthers((value) => !value), [])
  const summary = useMemo(() => weekSummary({ days: daily.days, weeks: daily.weeks, weekStart, showOthers }), [daily.days, daily.weeks, weekStart, showOthers])

  const { header, workLabel } = summary ?? emptyWeek(daily.days, weekStart)
  const weekHeader = (
    <WeekHeader
      header={header}
      workLabel={workLabel}
      previousWeek={previousWeek}
      nextWeek={nextWeek}
      onlyWork={!showOthers}
      onToggleOnlyWork={toggleOthers}
      onNavigate={onNavigate}
      onSwitchPeriod={onSwitchPeriod}
    />
  )

  if (!summary) {
    return (
      <main className={layout.page}>
        <div className={layout.content}>
          {weekHeader}
          <div className={styles.empty}>
            <Icon name="event_busy" size={40} />
            <p className={styles.emptyMessage}>No hay datos para esa semana</p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className={layout.page}>
      <div className={layout.content}>
        {weekHeader}
        <StatTiles tiles={summary.tiles} />
        <div className={clsx(layout.columns, styles.columns)}>
          <div className={clsx(layout.main, styles.main)}>
            <WeekTimeCard chart={summary.time} />
          </div>
          <div className={clsx(layout.side, styles.side)}>
            <RepoSharesCard repos={summary.repos} />
            <OutcomeCard rows={summary.outcome} />
          </div>
        </div>
        <WeekTopicsCard table={summary.topics} />
        <div className={clsx(layout.columns, styles.columns)}>
          <div className={clsx(layout.main, styles.main)}>
            <MergedPrsCard items={summary.prs.merged} />
          </div>
          <div className={clsx(layout.side, styles.side)}>
            <OpenPrsCard waiting={summary.prs.waiting} drafts={summary.prs.drafts} />
            <MondayMovesCard panel={summary.monday} />
          </div>
        </div>
      </div>
    </main>
  )
}

export default Week
