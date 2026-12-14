import { useMemo } from 'react'
import { dayKeyOf } from '../domain/days'
import { adjacentDays, landingDay, navigableDays } from '../domain/navigation'
import { readDaily, type DailyData } from './data/readDaily'
import { useHashRoute } from './hooks/useHashRoute'
import EmptyState from './components/EmptyState/EmptyState'
import Summary from './screens/Summary/Summary'
import DailyMode from './screens/DailyMode/DailyMode'
import TopicDetail from './screens/TopicDetail/TopicDetail'

interface DailyAppProps {
  daily: DailyData
}

const DailyApp = ({ daily }: DailyAppProps) => {
  const days = useMemo(() => navigableDays(daily.days), [daily])
  const defaultDay = useMemo(() => landingDay(dayKeyOf(new Date(daily.generatedAt)), daily.days), [daily])
  const [route, navigate] = useHashRoute(defaultDay)
  const file = daily.days[route.day] ?? daily.days[defaultDay]
  if (!file) return <EmptyState message="No hay datos para ese día" />
  if (route.view === 'daily') return <DailyMode file={file} onBack={() => navigate({ day: file.day, view: 'resumen' })} />
  if (route.view === 'tema') return <TopicDetail file={file} topicId={route.topicId} />
  const { previous, next } = adjacentDays(days, file.day)
  return <Summary file={file} previousDay={previous} nextDay={next} onNavigate={navigate} />
}

const App = () => {
  const daily = useMemo(readDaily, [])
  if (!daily) return <EmptyState message="Todavía no hay datos: corré bun run daily" />
  return <DailyApp daily={daily} />
}

export default App
