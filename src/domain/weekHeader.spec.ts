import { at, sampleDayFile, topicOn } from './__fixtures__/builders'
import { emptyWeekHeader, weekHeader } from './weekHeader'
import { weekCoverage } from './weeks'
import type { DayFile } from './types'

const build = (weekStart: string, files: DayFile[]) => {
  const coverage = weekCoverage(files)
  if (!coverage) throw new Error('no coverage')
  return weekHeader({ weekStart, files, coverage, workLabel: 'Acme' })
}

const workDay = (day: string, repo: string, sessions: number, prompts: number): DayFile =>
  sampleDayFile({
    day,
    stats: { ...sampleDayFile().stats, sessions, prompts },
    topics: [topicOn(day, '09:00', '10:00', { id: `${day}-${repo}`, repo })],
  })

const sundayFile = workDay('2026-12-13', 'acme/web-app', 1, 3)

describe('weekHeader', () => {
  const files = [
    workDay('2026-12-07', 'acme/web-app', 10, 50),
    workDay('2026-12-08', 'acme/design-kit', 8, 40),
    workDay('2026-12-09', 'acme/api', 5, 30),
    workDay('2026-12-10', 'acme/web-app', 3, 20),
    workDay('2026-12-11', 'acme/api', 1, 8),
    sampleDayFile({ day: '2026-12-12', stats: { ...sampleDayFile().stats, sessions: 0, prompts: 0 }, topics: [] }),
    sundayFile,
  ]
  const header = build('2026-12-07', files)

  it('writes the eyebrow with the month once when it does not change', () => {
    expect(header.eyebrow).toBe('Semana del lunes 7 al domingo 13 de diciembre')
  })

  it('titles the screen', () => {
    expect(header.title).toBe('Cómo fue tu semana')
  })

  it('counts sessions, prompts, repos and days with work', () => {
    expect(header.subtitle).toBe('28 sesiones de Claude Code y 151 prompts en 3 repos de Acme · 6 días con trabajo')
  })

  it('writes the nav label with the month once', () => {
    expect(header.navLabel).toBe('7 – 13 dic')
  })
})

describe('weekHeader across months', () => {
  const header = build('2025-12-29', [workDay('2026-01-04', 'acme/web-app', 1, 1)])

  it('names both months in the eyebrow', () => {
    expect(header.eyebrow).toBe('Semana del lunes 29 de diciembre al domingo 4 de enero')
  })

  it('names both months in the nav label', () => {
    expect(header.navLabel).toBe('29 dic – 4 ene')
  })

  it('uses singulars for one of each', () => {
    expect(header.subtitle).toBe('1 sesión de Claude Code y 1 prompt en 1 repo de Acme · 1 día con trabajo')
  })
})

describe('weekHeader without work', () => {
  it('says there were no sessions', () => {
    const file = sampleDayFile({ day: '2026-12-13', stats: { ...sampleDayFile().stats, sessions: 0, prompts: 0 }, topics: [] })
    expect(build('2026-12-07', [file]).subtitle).toBe('No hubo sesiones de trabajo esta semana')
  })
})

describe('weekHeader in progress', () => {
  it('adds the last day when the week is still running', () => {
    const file = workDay('2026-12-10', 'acme/web-app', 1, 1)
    expect(build('2026-12-07', [file]).eyebrow).toBe('Semana del lunes 7 al domingo 13 de diciembre · hasta el jueves 10')
  })

  it('adds the time when the last day is partial', () => {
    const file = { ...workDay('2026-12-11', 'acme/web-app', 1, 1), range: { start: at('00:00', '2026-12-11'), end: at('18:00', '2026-12-11') } }
    expect(build('2026-12-07', [file]).eyebrow).toBe('Semana del lunes 7 al domingo 13 de diciembre · hasta el viernes 11 a las 18:00')
  })
})

describe('emptyWeekHeader', () => {
  it('names the week without counts', () => {
    expect(emptyWeekHeader('2026-11-02')).toEqual({
      eyebrow: 'Semana del lunes 2 al domingo 8 de noviembre',
      title: 'Cómo fue tu semana',
      subtitle: null,
      navLabel: '2 – 8 nov',
    })
  })
})
