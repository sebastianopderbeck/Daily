import type { DayFile, MondayItem, WeekSnapshots } from './types'
import { mondayVariant, type StatusVariant } from './statusVariant'
import { knownItems } from './topicStories'

export interface MovePoint {
  label: string
  variant: StatusVariant
}

export interface MondayMove {
  id: string
  name: string
  url: string
  from: MovePoint
  to: MovePoint
}

export type MondayMovesPanel = { kind: 'sin-datos' } | { kind: 'una-foto' } | { kind: 'movimientos'; moves: MondayMove[]; unchanged: number }

const NEW_POINT: MovePoint = { label: 'Nuevo', variant: 'neutral' }
const LEFT_POINT: MovePoint = { label: 'Salió del sprint', variant: 'neutral' }

const pointOf = (status: string): MovePoint => ({ label: status, variant: mondayVariant(status) })

const moveOf = ({ id, name, url }: MondayItem, from: MovePoint, to: MovePoint): MondayMove => ({ id, name, url, from, to })

export const mondayMoves = (snapshots: WeekSnapshots | undefined): MondayMovesPanel => {
  if (!snapshots) return { kind: 'sin-datos' }
  const { inicio, cierre } = snapshots
  if (inicio.takenAt.getTime() === cierre.takenAt.getTime()) return { kind: 'una-foto' }
  const before = new Map(inicio.items.map((item) => [item.id, item]))
  const after = new Set(cierre.items.map((item) => item.id))
  const reached = cierre.items.flatMap((item) => {
    const previous = before.get(item.id)
    if (!previous) return [moveOf(item, NEW_POINT, pointOf(item.status))]
    return previous.status === item.status ? [] : [moveOf(item, pointOf(previous.status), pointOf(item.status))]
  })
  const left = inicio.items.filter((item) => !after.has(item.id)).map((item) => moveOf(item, pointOf(item.status), LEFT_POINT))
  const unchanged = cierre.items.filter((item) => before.get(item.id)?.status === item.status).length
  return { kind: 'movimientos', moves: [...reached, ...left], unchanged }
}

export const weekMondayItems = (snapshots: WeekSnapshots | undefined, files: DayFile[]): MondayItem[] => {
  if (snapshots) return [...snapshots.cierre.items, ...snapshots.cierre.linkedItems]
  const last = [...files].sort((a, b) => a.day.localeCompare(b.day)).at(-1)
  return last ? knownItems(last.monday) : []
}
