import { dailyFootnote, daySubtitle, hiddenSessionsText, statTiles } from './daySummary'
import { at, sampleDayFile, sampleWindowFile, topic } from './__fixtures__/builders'

describe('daySubtitle', () => {
  it('counts sessions and work repos', () => {
    const file = sampleDayFile({
      topics: [
        topic({ start: '09:00', end: '10:00' }),
        topic({ start: '11:00', end: '12:00', id: 'b', repo: 'acme/design-kit' }),
        topic({ start: '13:00', end: '14:00', id: 'c', repo: 'mio/side-project', isWork: false }),
      ],
    })
    expect(daySubtitle(file)).toBe('2 sesiones de Claude Code en 2 repos de Acme')
  })

  it('says when there was no work', () => {
    expect(daySubtitle(sampleDayFile({ stats: { ...sampleDayFile().stats, sessions: 0 }, topics: [] }))).toBe('No hubo sesiones de trabajo este día')
  })
})

describe('statTiles', () => {
  it('builds the four tiles', () => {
    expect(statTiles(sampleDayFile()).map(({ label, value, detail }) => [label, value, detail])).toEqual([
      ['Sesiones de trabajo', '2', '1 en worktrees'],
      ['Tiempo con Claude', '1 h', 'De 11:00 a 17:25'],
      ['Prompts', '6', '≈ 20 acciones de Claude'],
      ['PRs esperando review', '1', '0 mergeados ese día'],
    ])
  })
})

describe('statTiles of a window', () => {
  it('counts the merges since the previous daily', () => {
    expect(statTiles(sampleWindowFile()).at(-1)?.detail).toBe('0 mergeados desde la daily anterior')
  })

  it('names the days of activity that spans several days', () => {
    const stats = { ...sampleWindowFile().stats, first: at('13:59', '2026-12-12'), last: at('10:59', '2026-12-14') }
    expect(statTiles(sampleWindowFile({ stats }))[1]?.detail).toBe('De Sáb 12 13:59 a Lun 14 10:59')
  })
})

describe('hiddenSessionsText', () => {
  const { stats } = sampleDayFile()

  it('names the hidden repos', () => {
    expect(hiddenSessionsText(stats, 'Acme', false)).toBe('1 sesión fuera de Acme oculta (side-project)')
    expect(hiddenSessionsText(stats, 'Acme', true)).toBe('Mostrando 1 sesión fuera de Acme (side-project)')
  })

  it('is empty when nothing is hidden', () => {
    expect(hiddenSessionsText({ ...stats, hiddenSessions: 0, hiddenRepos: [] }, 'Acme', false)).toBeNull()
  })
})

describe('dailyFootnote', () => {
  it('says what the text was built from', () => {
    expect(dailyFootnote(sampleDayFile())).toBe('Armado con 2 sesiones de Claude, 1 PR y tu sprint de Monday. Editalo en el resumen antes de la daily.')
  })
})
