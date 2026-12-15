import { useCallback, useMemo, useState } from 'react'
import type { DailySchedule, DayFile, DayKey, RoutePeriod } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import { hiddenSessionsText, statTiles } from '../../../domain/daySummary'
import { periodSubtitle, scriptStorageKey, timelineEmptyText, timelineTitle } from '../../../domain/periodLabels'
import { topicRows } from '../../../domain/topicRows'
import { prPanel } from '../../../domain/prPanel'
import { mondayPanel } from '../../../domain/mondayPanel'
import { dayKeyOf } from '../../../domain/days'
import { fullDayLabel } from '../../../domain/dayLabels'
import { formatLocalTime } from '../../../domain/timezone'
import Icon from '../../components/Icon/Icon'
import SummaryHeader from './SummaryHeader'
import ScriptCard from './ScriptCard'
import StatTiles from './StatTiles'
import { storyMarks } from '../../../domain/storyMarks'
import TimelineCard from './TimelineCard'
import ScheduleCard from './ScheduleCard'
import TopicsTable from './TopicsTable'
import PullRequestsPanel from './PullRequestsPanel'
import MondayPanel from './MondayPanel'
import styles from './Summary.module.css'

interface SummaryProps {
  file: DayFile
  previousDay: DayKey | null
  nextDay: DayKey | null
  onNavigate: (route: Route) => void
  onSwitchPeriod: (period: RoutePeriod) => void
  schedule: DailySchedule
  repoDir: string | null
}

const Summary = ({ file, previousDay, nextDay, onNavigate, onSwitchPeriod, schedule, repoDir }: SummaryProps) => {
  const [showOthers, setShowOthers] = useState(false)
  const toggleOthers = useCallback(() => setShowOthers((value) => !value), [])
  const rows = useMemo(() => topicRows(file, showOthers), [file, showOthers])
  const prs = useMemo(() => prPanel(file), [file])
  const monday = useMemo(() => mondayPanel(file), [file])
  const marks = useMemo(() => storyMarks(file), [file])
  const generatedAt = new Date(file.generatedAt)
  const footer = `Sesiones leídas de ~/.claude/projects, PRs de GitHub y tu sprint de Monday. Generado el ${fullDayLabel(dayKeyOf(generatedAt))} a las ${formatLocalTime(generatedAt)}.`

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <SummaryHeader
          file={file}
          subtitle={periodSubtitle(file)}
          previousDay={previousDay}
          nextDay={nextDay}
          onlyWork={!showOthers}
          onToggleOnlyWork={toggleOthers}
          onNavigate={onNavigate}
          onSwitchPeriod={onSwitchPeriod}
        />
        <ScriptCard key={scriptStorageKey(file)} storageKey={scriptStorageKey(file)} script={file.script} />
        <StatTiles tiles={statTiles(file)} />
        <div className={styles.columns}>
          <div className={styles.main}>
            <TimelineCard
              title={timelineTitle(file)}
              emptyText={timelineEmptyText(file)}
              period={file.kind}
              day={file.day}
              strips={file.strips}
              marks={marks}
              showOthers={showOthers}
              hiddenText={hiddenSessionsText(file.stats, file.workLabel, showOthers)}
              onToggleOthers={toggleOthers}
            />
            <TopicsTable period={file.kind} day={file.day} emptyText={timelineEmptyText(file)} rows={rows} />
          </div>
          <div className={styles.side}>
            <PullRequestsPanel panel={prs} error={file.pullRequests.error} />
            <MondayPanel panel={monday} error={file.monday.error} />
          </div>
        </div>
        <ScheduleCard schedule={schedule} repoDir={repoDir} />
        <footer className={styles.footer}>
          <Icon name="info" size={18} />
          {footer}
        </footer>
      </div>
    </main>
  )
}

export default Summary
