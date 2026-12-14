import { ruleNecesito, ruleScript } from './ruleScript'
import { at, hoursAgo, mondayItem, pr, topic } from './__fixtures__/builders'

const now = at('10:55', '2026-12-14')
const base = {
  topics: [topic({ start: '16:02', end: '17:25', id: 't1', name: 'Modales a la design-kit' })],
  prsByTopic: new Map([['t1', [pr({ number: 2214 }), pr({ number: 2215 })]]]),
  openPrs: [],
  items: [mondayItem({ name: 'Configuración de Tiendas', status: 'En Desarrollo' }), mondayItem({ id: '2', name: 'Migrar Pagos', status: 'Por hacer' })],
  inProgressLabel: 'En Desarrollo',
  now,
}

describe('ruleScript', () => {
  it('lists the work topics with their pull requests', () => {
    expect(ruleScript(base).ayer).toEqual(['Modales a la design-kit (#2214, #2215)'])
  })

  it('takes today from the items in progress', () => {
    expect(ruleScript(base).hoy).toEqual(['Configuración de Tiendas'])
  })

  it('asks for stale reviews in days after 48 hours', () => {
    expect(ruleScript({ ...base, openPrs: [pr({ number: 2204, title: 'Sidebar', createdAt: hoursAgo(50, now) })] }).necesito).toContain(
      'Review de #2204 (Sidebar): esperando hace 2 días',
    )
  })

  it('asks for stale reviews in hours before 48 hours', () => {
    expect(ruleScript({ ...base, openPrs: [pr({ number: 2212, title: 'Chat', createdAt: hoursAgo(30, now) })] }).necesito).toEqual([
      'Review de #2212 (Chat): esperando hace 30 h',
    ])
  })

  it('points out very large pull requests', () => {
    expect(ruleScript({ ...base, openPrs: [pr({ number: 2214, changedFiles: 102, createdAt: hoursAgo(2, now) })] }).necesito).toEqual([
      '#2214 toca 102 archivos',
    ])
  })

  it('ignores drafts and fresh pull requests', () => {
    expect(ruleScript({ ...base, openPrs: [pr({ isDraft: true, createdAt: hoursAgo(80, now) }), pr({ createdAt: hoursAgo(3, now) })] }).necesito).toEqual([])
  })

  it('stays empty on a day without work', () => {
    expect(ruleScript({ ...base, topics: [] })).toEqual({ ayer: [], hoy: [], necesito: [], source: 'rules' })
  })

  it('caps what it needs at four, the pull requests of the day first', () => {
    const others = Array.from({ length: 6 }, (_, index) => pr({ number: 3000 + index, title: `PR ${index}`, createdAt: hoursAgo(30, now) }))
    const ofTheDay = pr({ number: 2214, title: 'Modales', createdAt: hoursAgo(30, now) })
    const { necesito } = ruleScript({ ...base, openPrs: [...others, ofTheDay] })
    expect(necesito).toHaveLength(4)
    expect(necesito[0]).toBe('Review de #2214 (Modales): esperando hace 30 h')
  })

  it('keeps every need for claude', () => {
    const others = Array.from({ length: 6 }, (_, index) => pr({ number: 3000 + index, createdAt: hoursAgo(30, now) }))
    expect(ruleNecesito({ ...base, openPrs: others })).toHaveLength(6)
  })

  it('caps yesterday at six topics', () => {
    const topics = Array.from({ length: 8 }, (_, index) => topic({ start: '09:00', end: '09:30', id: `t${index}`, name: `Tema ${index}` }))
    expect(ruleScript({ ...base, topics, prsByTopic: new Map() }).ayer).toHaveLength(6)
  })
})
