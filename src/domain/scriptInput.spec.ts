import { buildScriptInput, describePr, scriptTopicsFor } from './scriptInput'
import { at, mondayItem, pr, topic } from './__fixtures__/builders'

describe('describePr', () => {
  it('says the state and the size', () => {
    expect(describePr(pr({ number: 2214, title: 'Modales', changedFiles: 102 }))).toBe('#2214 Modales (esperando review, 102 archivos)')
    expect(describePr(pr({ number: 1, title: 'A', isDraft: true, changedFiles: 3 }))).toBe('#1 A (borrador, 3 archivos)')
    expect(describePr(pr({ number: 2, title: 'B', state: 'MERGED', changedFiles: 4 }))).toBe('#2 B (mergeado, 4 archivos)')
  })
})

describe('scriptTopicsFor', () => {
  const friday = topic({ start: '16:02', end: '17:25', id: 'f', name: 'Viernes' })
  const friday11 = { ...friday, start: at('16:02', '2026-12-11'), end: at('17:25', '2026-12-11') }
  const saturday = { ...topic({ start: '10:00', end: '11:00', id: 'f', name: 'Sábado' }), start: at('10:00', '2026-12-12'), end: at('11:00', '2026-12-12') }
  const personal = { ...saturday, id: 'p', isWork: false }
  const byDay = new Map([
    ['2026-12-11', [friday11]],
    ['2026-12-12', [saturday, personal]],
    ['2026-12-13', []],
  ])

  it('adds the work of the following weekend to a business day, with its own ids', () => {
    expect(scriptTopicsFor('2026-12-11', byDay).map((item) => [item.id, item.name])).toEqual([
      ['f', 'Viernes'],
      ['2026-12-12:f', 'Sábado'],
    ])
  })

  it('keeps a weekend day to its own work', () => {
    expect(scriptTopicsFor('2026-12-12', byDay).map((item) => item.id)).toEqual(['f'])
  })
})

describe('buildScriptInput', () => {
  const input = buildScriptInput({
    day: '2026-12-10',
    topics: [
      topic({
        start: '16:02',
        end: '17:25',
        id: 't1',
        name: 'Modales',
        promptSamples: ['migrá los modales'],
        commits: [{ sha: 'a', at: at('16:51'), headline: 'feat: modal' }],
      }),
    ],
    prsByTopic: new Map([['t1', [pr({ number: 2214, title: 'Modales', mondayItemId: '9' })]]]),
    openPrs: [pr({ number: 2214, title: 'Modales', mondayItemId: '9' }), pr({ number: 2215, title: 'Chat' })],
    items: [mondayItem({ name: 'Configuración de Tiendas', status: 'En Desarrollo' })],
    ruleNecesito: ['#2214 toca 102 archivos'],
  })

  it('describes each topic with local times, prompts, commits and pull requests', () => {
    expect(input.topics[0]).toEqual({
      id: 't1',
      name: 'Modales',
      repo: 'acme/web-app',
      branch: 'feat/x',
      start: '2026-12-10 16:02',
      end: '2026-12-10 17:25',
      prompts: ['migrá los modales'],
      commits: ['feat: modal'],
      prs: ['#2214 Modales (esperando review, 12 archivos)'],
    })
  })

  it('leaves the window out of a day', () => {
    expect(input).not.toHaveProperty('ventana')
  })

  it('stamps the window', () => {
    const windowInput = buildScriptInput({
      day: '2026-12-14',
      topics: [],
      prsByTopic: new Map(),
      openPrs: [],
      items: [],
      ruleNecesito: [],
      ventana: { start: at('11:00', '2026-12-11'), end: at('11:00', '2026-12-14') },
    })
    expect(windowInput.ventana).toEqual({ desde: '2026-12-11 11:00', hasta: '2026-12-14 11:00' })
  })

  it('adds the pull requests without a Monday item to what I need', () => {
    expect(input.ruleNecesito).toEqual(['#2214 toca 102 archivos', '#2215 no tiene item en Monday'])
  })

  it('keeps only name and status of the items', () => {
    expect(input.mondayItems).toEqual([{ name: 'Configuración de Tiendas', status: 'En Desarrollo' }])
  })
})
