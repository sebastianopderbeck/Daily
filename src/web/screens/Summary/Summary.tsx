import { useCallback, useMemo, useState } from 'react'
import type { DayFile, DayKey } from '../../../domain/types'
import type { Route } from '../../../domain/navigation'
import { daySubtitle, hiddenSessionsText, statTiles } from '../../../domain/daySummary'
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
import TimelineCard from './TimelineCard'
import TopicsTable from './TopicsTable'
import PullRequestsPanel from './PullRequestsPanel'
import MondayPanel from './MondayPanel'
import styles from './Summary.module.css'

interface SummaryProps {
  file: DayFile
  previousDay: DayKey | null
  nextDay: DayKey | null
  onNavigate: (route: Route) => void
}

const Summary = ({ file, previousDay, nextDay, onNavigate }: SummaryProps) => {
  const [showOthers, setShowOthers] = useState(false)
  const toggleOthers = useCallback(() => setShowOthers((value) => !value), [])
  const rows = useMemo(() => topicRows(file, showOthers), [file, showOthers])
  const prs = useMemo(() => prPanel(file), [file])
  const monday = useMemo(() => mondayPanel(file), [file])
  const generatedAt = new Date(file.generatedAt)
  const footer = `Sesiones leídas de ~/.claude/projects, PRs de GitHub y tu sprint de Monday. Generado el ${fullDayLabel(dayKeyOf(generatedAt))} a las ${formatLocalTime(generatedAt)}.`

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <SummaryHeader
          file={file}
          subtitle={daySubtitle(file)}
          previousDay={previousDay}
          nextDay={nextDay}
          onlyWork={!showOthers}
          onToggleOnlyWork={toggleOthers}
          onNavigate={onNavigate}
        />
        <ScriptCard key={file.day} day={file.day} script={file.script} />
        <StatTiles tiles={statTiles(file)} />
        <div className={styles.columns}>
          <div className={styles.main}>
            <TimelineCard
              day={file.day}
              timeline={file.timeline}
              timelineAll={file.timelineAll}
              showOthers={showOthers}
              hiddenText={hiddenSessionsText(file.stats, file.workLabel, showOthers)}
              onToggleOthers={toggleOthers}
            />
            <TopicsTable day={file.day} rows={rows} />
          </div>
          <div className={styles.side}>
            <PullRequestsPanel panel={prs} error={file.pullRequests.error} />
            <MondayPanel panel={monday} error={file.monday.error} />
          </div>
        </div>
        <footer className={styles.footer}>
          <Icon name="info" size={18} />
          {footer}
        </footer>
      </div>
    </main>
  )
}

export default Summary
