import { mondayItem, at } from './__fixtures__/builders'
import type { MondaySnapshot, WeekSnapshots } from './types'
import { nextWeekSnapshots } from './weekSnapshots'

const snapshotAt = (hhmm: string, day: string): MondaySnapshot => ({ takenAt: at(hhmm, day), items: [mondayItem()], linkedItems: [] })

describe('nextWeekSnapshots', () => {
  it('starts both snapshots with the first one of the week', () => {
    const snapshot = snapshotAt('10:00', '2026-12-09')
    expect(nextWeekSnapshots(null, snapshot)).toEqual({ week: '2026-12-07', inicio: snapshot, cierre: snapshot })
  })

  it('only replaces cierre within the same week', () => {
    const first = snapshotAt('10:00', '2026-12-08')
    const last = snapshotAt('18:00', '2026-12-11')
    const existing: WeekSnapshots = { week: '2026-12-07', inicio: first, cierre: first }
    expect(nextWeekSnapshots(existing, last)).toEqual({ week: '2026-12-07', inicio: first, cierre: last })
  })

  it('starts over when the existing snapshots belong to another week', () => {
    const old = snapshotAt('18:00', '2026-12-04')
    const snapshot = snapshotAt('10:00', '2026-12-08')
    const existing: WeekSnapshots = { week: '2026-11-30', inicio: old, cierre: old }
    expect(nextWeekSnapshots(existing, snapshot)).toEqual({ week: '2026-12-07', inicio: snapshot, cierre: snapshot })
  })
})
