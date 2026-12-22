import { useEffect, useMemo } from 'react'
import { readDaily, type DailyData } from './data/readDaily'
import { PendingProvider } from './data/pendingContext'
import { useDailyNavigation } from './hooks/useDailyNavigation'
import EmptyState from './components/EmptyState/EmptyState'
import Summary from './screens/Summary/Summary'
import DailyMode from './screens/DailyMode/DailyMode'
import TopicDetail from './screens/TopicDetail/TopicDetail'
import Week from './screens/Week/Week'
import Pending from './screens/Pending/Pending'
import { PENDING_OFF_TEXT } from '../domain/pendingLabels'
import { endEntranceWhenFinished } from './motion/entrance'

const NO_WINDOWS = 'Todavía no hay datos de daily a daily: se arman en la próxima corrida (o corré bun run daily)'

interface DailyAppProps {
  daily: DailyData
}

const DailyApp = ({ daily }: DailyAppProps) => {
  const { route, file, previous, next, navigate, switchPeriod } = useDailyNavigation(daily)
  useEffect(() => {
    void endEntranceWhenFinished()
  }, [])
  if (route.period === 'semana') {
    return <Week daily={daily} weekStart={route.day} previousWeek={previous} nextWeek={next} onNavigate={navigate} onSwitchPeriod={switchPeriod} />
  }
  if (route.period === 'pendientes') {
    if (!daily.pendientes) return <EmptyState message={PENDING_OFF_TEXT} action={{ label: 'Ver por día', onClick: () => switchPeriod('dia') }} />
    return <Pending file={daily.pendientes} generatedAt={daily.generatedAt} onSwitchPeriod={switchPeriod} />
  }
  if (!file && route.period === 'ventana') return <EmptyState message={NO_WINDOWS} action={{ label: 'Ver por día', onClick: () => switchPeriod('dia') }} />
  if (!file) return <EmptyState message="No hay datos para ese día" />
  if (route.view === 'daily') return <DailyMode file={file} onBack={() => navigate({ period: file.kind, day: file.day, view: 'resumen' })} />
  if (route.view === 'tema') return <TopicDetail file={file} topicId={route.topicId} />
  return (
    <Summary
      file={file}
      previousDay={previous}
      nextDay={next}
      onNavigate={navigate}
      onSwitchPeriod={switchPeriod}
      schedule={daily.schedule}
      repoDir={daily.repoDir}
    />
  )
}

const App = () => {
  const daily = useMemo(readDaily, [])
  if (!daily) return <EmptyState message="Todavía no hay datos: corré bun run daily" />
  return (
    <PendingProvider file={daily.pendientes}>
      <DailyApp daily={daily} />
    </PendingProvider>
  )
}

export default App
