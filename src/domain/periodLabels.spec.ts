import {
  dailyModeEyebrow,
  dailyModeTitle,
  periodNavLabel,
  periodSubtitle,
  periodOptions,
  periodTitle,
  scriptStorageKey,
  summaryEyebrow,
  timelineEmptyText,
  timelineTitle,
  topicBackLabel,
  topicWhen,
} from './periodLabels'
import { at, sampleDayFile, sampleWindowFile, topic } from './__fixtures__/builders'

const day = sampleDayFile()
const window = sampleWindowFile()

describe('periodLabels of a day', () => {
  it('titles the summary and the daily mode by the day', () => {
    expect(periodTitle(day)).toBe('Qué hiciste el jueves 10')
    expect(periodSubtitle(day)).toBe('2 sesiones de Claude Code en 1 repo de Acme')
    expect(periodNavLabel(day)).toBe('Jue 10 dic')
    expect(dailyModeTitle(day)).toBe('Qué hice el jueves')
    expect(topicBackLabel(day)).toBe('Resumen del jueves 10')
  })

  it('says when the daily is and when it was generated', () => {
    expect(summaryEyebrow(day)).toBe('Daily de las 11:00 · generado 10:55')
    expect(summaryEyebrow(sampleDayFile({ dailyAt: null }))).toBe('Daily · generado 10:55')
    expect(dailyModeEyebrow(day)).toBe('Tu turno · viernes 11, 11:00')
    expect(dailyModeEyebrow(sampleDayFile({ dailyAt: null }))).toBe('Tu turno · viernes 11')
  })

  it('keeps the timeline and the edits of a day', () => {
    expect(timelineTitle(day)).toBe('Tu día con Claude')
    expect(timelineEmptyText(day)).toBe('No hubo sesiones de trabajo este día')
    expect(scriptStorageKey(day)).toBe('daily:script:2026-12-10')
  })
})

describe('periodLabels of a window', () => {
  it('titles the summary and the daily mode since the previous daily', () => {
    expect(periodTitle(window)).toBe('Qué hiciste desde la daily del viernes')
    expect(periodSubtitle(window)).toBe('Vie 11 11:00 → Lun 14 11:00 · 2 sesiones de Claude Code en 1 repo de Acme')
    expect(periodNavLabel(window)).toBe('Daily Lun 14')
    expect(dailyModeTitle(window)).toBe('Qué hice desde el viernes')
    expect(dailyModeEyebrow(window)).toBe('Tu turno · lunes 14, 11:00')
    expect(topicBackLabel(window)).toBe('Resumen de la daily del lunes 14')
  })

  it('says when there was no work since the previous daily', () => {
    expect(periodSubtitle(sampleWindowFile({ stats: { ...window.stats, sessions: 0 }, topics: [] }))).toBe(
      'Vie 11 11:00 → Lun 14 11:00 · No hubo sesiones de trabajo desde la daily anterior',
    )
  })

  it('keeps the timeline and the edits of a window apart', () => {
    expect(timelineTitle(window)).toBe('Entre dailies con Claude')
    expect(timelineEmptyText(window)).toBe('No hubo sesiones de trabajo desde la daily anterior')
    expect(scriptStorageKey(window)).toBe('daily:script:ventana:2026-12-14')
  })
})

describe('topicWhen', () => {
  it('says the day and the span of a topic', () => {
    expect(topicWhen(topic({ start: '16:02', end: '17:25' }))).toBe('Jue 10 dic · 16:02–17:25')
    expect(topicWhen({ ...topic({ start: '16:02', end: '10:40' }), end: at('10:40', '2026-12-14') })).toBe('Jue 10 dic · Jue 10 16:02–Lun 14 10:40')
  })
})

describe('periodOptions', () => {
  it('offers the day, the window and the week views in order', () => {
    expect(periodOptions(false).map(({ kind, label }) => [kind, label])).toEqual([
      ['dia', 'Día'],
      ['ventana', 'Daily a daily'],
      ['semana', 'Semana'],
    ])
  })

  it('adds pending at the end when there is a pending file', () => {
    expect(
      periodOptions(true)
        .map(({ kind, label }) => [kind, label])
        .at(-1),
    ).toEqual(['pendientes', 'Pendientes'])
    expect(periodOptions(true)).toHaveLength(4)
  })
})
