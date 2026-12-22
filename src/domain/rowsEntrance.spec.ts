import { entranceFallbackMs, entranceRowCount } from './rowsEntrance'
import type { InboxGroup, InboxRow } from './pendingInbox'

const rows = (count: number): InboxRow[] => Array.from({ length: count }, (_, index) => ({ permalink: `p${index}` }) as InboxRow)

const group = (id: InboxGroup['id'], count: number, collapsible = false): InboxGroup => ({ id, label: id, collapsible, rows: rows(count) })

describe('entranceRowCount', () => {
  it('cuenta las filas de los grupos abiertos y deja afuera los colapsables', () => {
    expect(entranceRowCount([group('sin-empezar', 3), group('en-curso', 2), group('hecho', 4, true)])).toBe(5)
  })

  it('es cero sin grupos', () => {
    expect(entranceRowCount([])).toBe(0)
  })
})

describe('entranceFallbackMs', () => {
  it('espera 35 ms por fila más los 300 ms de la última', () => {
    expect(entranceFallbackMs(4)).toBe(440)
    expect(entranceFallbackMs(0)).toBe(300)
  })
})
