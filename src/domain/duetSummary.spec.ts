import { weekSummaryForDuet, windowSummary } from './duetSummary'
import { at, pr, topicOn } from './__fixtures__/builders'

const range = { start: at('11:00', '2026-12-11'), end: at('11:00', '2026-12-14') }
const now = at('10:35', '2026-12-14')
const modales = topicOn('2026-12-11', '16:00', '17:30', {
  name: 'Modales',
  activeMs: 90 * 60_000,
  promptSamples: ['texto privado del prompt'],
  commits: ['a', 'b', 'c', 'd', 'e', 'f'].map((headline) => ({ sha: headline, at: at('16:30', '2026-12-11'), headline })),
})
const personal = topicOn('2026-12-12', '10:00', '11:00', { id: 'p', name: 'Gastos', repo: 'mio/side-project', isWork: false })

describe('windowSummary', () => {
  const summary = windowSummary({
    day: '2026-12-14',
    range,
    topics: [modales, personal],
    prs: [pr({ number: 2214, title: 'Modales' })],
    slack: { start: range.start, channels: ['soporte'] },
    now,
  })

  it('has the time per topic and repo, the pull requests and the last commits', () => {
    expect(summary).toEqual({
      tipo: 'ventana',
      dia: '2026-12-14',
      generado: '2026-12-14T10:35:00-03:00',
      desde: '2026-12-11T11:00:00-03:00',
      hasta: '2026-12-14T10:35:00-03:00',
      tiempoTotal: '1 h 30 m',
      porRepo: [{ repo: 'acme/web-app', tiempo: '1 h 30 m' }],
      temas: [
        {
          id: 'acme-web-app--feat-x',
          nombre: 'Modales',
          repo: 'acme/web-app',
          rama: 'feat/x',
          tiempo: '1 h 30 m',
          prs: ['#2214 Modales (esperando review, 12 archivos)'],
          commits: ['b', 'c', 'd', 'e', 'f'],
        },
      ],
      slack: { desde: '2026-12-11T11:00:00-03:00', canales: ['soporte'] },
    })
  })

  it('never carries prompts nor other projects', () => {
    const json = JSON.stringify(summary)
    expect(json).not.toContain('texto privado')
    expect(json).not.toContain('side-project')
    expect(json).not.toContain('Gastos')
  })

  it('leaves Slack out when it is not read', () => {
    expect(windowSummary({ day: '2026-12-14', range, topics: [], prs: [], slack: null, now })).toMatchObject({ slack: null, temas: [], tiempoTotal: '0 m' })
  })
})

describe('weekSummaryForDuet', () => {
  const tuesday = { ...topicOn('2026-12-15', '10:00', '11:00', { name: 'Modales' }), prompts: 9 }
  const summary = weekSummaryForDuet({
    week: '2026-12-14',
    now: at('17:35', '2026-12-18'),
    sources: [
      { day: '2026-12-16', topics: [topicOn('2026-12-16', '10:00', '10:30'), personal], topicSummaries: {}, prs: [pr({ number: 7, state: 'MERGED' })] },
      { day: '2026-12-15', topics: [tuesday], topicSummaries: { 'acme-web-app--feat-x': 'Modales migrados' }, prs: [pr({ number: 7 })] },
    ],
  })

  it('joins each topic across days, with the latest state of its pull requests and its summary', () => {
    expect(summary.temas).toEqual([
      {
        id: 'acme-web-app--feat-x',
        nombre: 'Modales',
        repo: 'acme/web-app',
        rama: 'feat/x',
        tiempo: '1 h 30 m',
        dias: ['2026-12-15', '2026-12-16'],
        prs: ['#7 Modales que faltaban con la design-kit (mergeado, 12 archivos)'],
        resumen: 'Modales migrados',
      },
    ])
  })

  it('has the time per day and repo, only of work', () => {
    expect(summary.tiempoTotal).toBe('1 h 30 m')
    expect(summary.porDia).toEqual([
      { dia: '2026-12-15', tiempo: '1 h' },
      { dia: '2026-12-16', tiempo: '30 m' },
    ])
    expect(summary.porRepo).toEqual([{ repo: 'acme/web-app', tiempo: '1 h 30 m' }])
  })
})
