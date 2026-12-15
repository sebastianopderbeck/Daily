import { mondayItem, at, sampleDayFile } from './__fixtures__/builders'
import { mondayMoves, weekMondayItems } from './mondayMoves'
import type { MondayItem, WeekSnapshots } from './types'

const snapshots = (inicio: MondayItem[], cierre: MondayItem[], linked: MondayItem[] = []): WeekSnapshots => ({
  week: '2026-12-07',
  inicio: { takenAt: at('10:00', '2026-12-08'), items: inicio, linkedItems: [] },
  cierre: { takenAt: at('18:00', '2026-12-11'), items: cierre, linkedItems: linked },
})

describe('mondayMoves', () => {
  it('has no data without snapshots', () => {
    expect(mondayMoves(undefined)).toEqual({ kind: 'sin-datos' })
  })

  it('is a single photo when both were taken at the same time', () => {
    const photo = { takenAt: at('10:00', '2026-12-08'), items: [], linkedItems: [] }
    expect(mondayMoves({ week: '2026-12-07', inicio: photo, cierre: { ...photo, takenAt: new Date(photo.takenAt.getTime()) } })).toEqual({ kind: 'una-foto' })
  })

  it('lists changes and new items in cierre order, then removed ones, and counts unchanged', () => {
    const moved = mondayItem({ id: 'a', name: 'Movida', status: 'En Desarrollo' })
    const same = mondayItem({ id: 'b', name: 'Igual', status: 'Listo' })
    const gone = mondayItem({ id: 'c', name: 'Salió', status: 'En Review', url: 'u-c' })
    const fresh = mondayItem({ id: 'd', name: 'Nueva', status: 'Por Testear', url: 'u-d' })
    const result = mondayMoves(snapshots([moved, same, gone], [fresh, { ...moved, status: 'Por Testear' }, same]))
    expect(result).toEqual({
      kind: 'movimientos',
      unchanged: 1,
      moves: [
        { id: 'd', name: 'Nueva', url: 'u-d', from: { label: 'Nuevo', variant: 'neutral' }, to: { label: 'Por Testear', variant: 'neutral' } },
        { id: 'a', name: 'Movida', url: moved.url, from: { label: 'En Desarrollo', variant: 'progress' }, to: { label: 'Por Testear', variant: 'neutral' } },
        { id: 'c', name: 'Salió', url: 'u-c', from: { label: 'En Review', variant: 'review' }, to: { label: 'Salió del sprint', variant: 'neutral' } },
      ],
    })
  })

  it('ignores linkedItems', () => {
    const item = mondayItem({ id: 'a' })
    expect(mondayMoves(snapshots([item], [item], [mondayItem({ id: 'z' })]))).toEqual({ kind: 'movimientos', moves: [], unchanged: 1 })
  })
})

describe('weekMondayItems', () => {
  it('uses cierre items and linked items when there are snapshots', () => {
    const a = mondayItem({ id: 'a' })
    const l = mondayItem({ id: 'l' })
    expect(weekMondayItems(snapshots([], [a], [l]), [sampleDayFile()])).toEqual([a, l])
  })

  it('falls back to the last file by day without snapshots', () => {
    const early = sampleDayFile({ day: '2026-12-08' })
    const late = sampleDayFile({ day: '2026-12-10', monday: { ...sampleDayFile().monday, items: [mondayItem({ id: 'late' })] } })
    expect(weekMondayItems(undefined, [late, early])).toEqual([mondayItem({ id: 'late' })])
  })

  it('is empty with no files', () => {
    expect(weekMondayItems(undefined, [])).toEqual([])
  })
})
