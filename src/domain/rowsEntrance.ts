import type { InboxGroup } from './pendingInbox'

const ROW_STAGGER_MS = 35
const ROW_ENTRANCE_MS = 300

export const entranceRowCount = (groups: InboxGroup[]): number =>
  groups.filter(({ collapsible }) => !collapsible).reduce((total, { rows }) => total + rows.length, 0)

export const entranceFallbackMs = (rowCount: number): number => rowCount * ROW_STAGGER_MS + ROW_ENTRANCE_MS
