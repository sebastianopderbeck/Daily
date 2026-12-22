import type { InboxGroup, InboxRow, PendingInbox } from './pendingInbox'

export const PENDING_OFF_TEXT = 'Pendientes de Slack está apagado: sumá "slack" a ~/.daily/config.json'

export const CONFIRM_TITLE = 'Para confirmar'

interface PlacedRow {
  group: InboxGroup
  row: InboxRow
}

export const groupHeading = ({ label, rows }: InboxGroup): string => `${label} · ${rows.length}`

export const groupToggleLabel = ({ label, rows }: InboxGroup, open: boolean): string =>
  open ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${rows.length} ${label.toLowerCase()}`

const placedRow = ({ groups }: PendingInbox, permalink: string): PlacedRow | null => {
  const group = groups.find(({ rows }) => rows.some((row) => row.permalink === permalink))
  const row = group?.rows.find((candidate) => candidate.permalink === permalink)
  return group && row ? { group, row } : null
}

export const answerAnnouncement = (before: PendingInbox, after: PendingInbox, permalink: string): string | null => {
  const from = placedRow(before, permalink)
  const to = placedRow(after, permalink)
  const title = to?.row.title ?? from?.row.title
  if (!title) return null
  const quoted = `«${title}»`
  if (!to) return `${quoted} volvió a ${CONFIRM_TITLE}`
  if (to.row.mark) return `${quoted} ${to.row.mark}`
  if (from?.group.id === to.group.id) return `${quoted} sigue en ${to.group.label}`
  return from?.row.mark ? `${quoted} volvió a ${to.group.label}` : `${quoted} pasó a ${to.group.label}`
}
