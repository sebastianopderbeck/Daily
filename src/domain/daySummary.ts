import type { DayFile, DayStats } from './types'
import { formatCount, formatDayStamp, formatDuration, isSameDay } from './durations'
import { formatLocalTime } from './timezone'

export interface TileComparison {
  text: string
  tone: 'good' | 'bad' | 'neutral'
}

export interface StatTile {
  id: string
  label: string
  value: string
  detail: string
  comparison?: TileComparison
  alert?: boolean
}

export const plural = (count: number, singular: string, pluralForm: string): string => `${count} ${count === 1 ? singular : pluralForm}`

const repoName = (fullName: string): string => fullName.split('/').at(-1) ?? fullName

export const daySubtitle = ({ stats, topics, workLabel }: DayFile): string => {
  if (stats.sessions === 0) return 'No hubo sesiones de trabajo este día'
  const repos = new Set(topics.filter((topic) => topic.isWork).map((topic) => topic.repo)).size
  return `${plural(stats.sessions, 'sesión', 'sesiones')} de Claude Code en ${plural(repos, 'repo', 'repos')} de ${workLabel}`
}

const activeSpan = (first: Date, last: Date): string => {
  const stamp = isSameDay(first, last) ? formatLocalTime : formatDayStamp
  return `De ${stamp(first)} a ${stamp(last)}`
}

const mergedSuffix = (file: DayFile): string => (file.kind === 'ventana' ? 'desde la daily anterior' : 'ese día')

export const statTiles = (file: DayFile): StatTile[] => {
  const { stats } = file
  return [
    {
      id: 'sessions',
      label: 'Sesiones de trabajo',
      value: String(stats.sessions),
      detail: stats.worktreeSessions > 0 ? `${stats.worktreeSessions} en worktrees` : 'Ninguna en worktrees',
    },
    {
      id: 'active',
      label: 'Tiempo con Claude',
      value: formatDuration(stats.activeMs),
      detail: stats.first && stats.last ? activeSpan(stats.first, stats.last) : 'Sin actividad',
    },
    { id: 'prompts', label: 'Prompts', value: String(stats.prompts), detail: `≈ ${formatCount(stats.toolUses)} acciones de Claude` },
    {
      id: 'prs',
      label: 'PRs esperando review',
      value: String(stats.waitingReview),
      detail: `${plural(stats.mergedToday, 'mergeado', 'mergeados')} ${mergedSuffix(file)}`,
    },
  ]
}

export const hiddenSessionsText = ({ hiddenSessions, hiddenRepos }: DayStats, workLabel: string, showing: boolean): string | null => {
  if (hiddenSessions === 0) return null
  const names = hiddenRepos.map(repoName).join(', ')
  const sessions = plural(hiddenSessions, 'sesión', 'sesiones')
  return showing
    ? `Mostrando ${sessions} fuera de ${workLabel} (${names})`
    : `${sessions} fuera de ${workLabel} ${hiddenSessions === 1 ? 'oculta' : 'ocultas'} (${names})`
}

export const dailyFootnote = ({ stats, pullRequests }: DayFile): string => {
  const prs = pullRequests.open.length + pullRequests.mergedToday.length
  return `Armado con ${plural(stats.sessions, 'sesión', 'sesiones')} de Claude, ${plural(prs, 'PR', 'PRs')} y tu sprint de Monday. Editalo en el resumen antes de la daily.`
}
