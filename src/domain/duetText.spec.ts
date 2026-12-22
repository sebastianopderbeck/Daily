import { coveringSlack, isFreshText, parseDuetText } from './duetText'
import { at } from './__fixtures__/builders'

const DAY = '2026-12-14'
const pedido = {
  permalink: 'https://acme.slack.com/archives/D1/p1',
  lugar: 'dm',
  canal: null,
  persona: 'Lu',
  autor: 'Lu',
  hora: '2026-12-11T17:15:00-03:00',
  frase: null,
  titulo: 'Sacar la confirmación',
  tipo: 'cambio',
  paraMi: 'seguro',
}
const raw = {
  dia: DAY,
  generado: '2026-12-14T10:47:00-03:00',
  ayer: [' Migré los modales (#2214) ', ''],
  hoy: ['Sigo con Tiendas'],
  necesito: [],
  resumenPorTema: [{ id: 't1', resumen: 'Modales migrados' }, { id: 't2' }],
  slack: { desde: '2026-12-11T11:00:00-03:00', hasta: '2026-12-14T10:46:00-03:00', pedidos: [pedido, { permalink: 'roto' }] },
}
const wanted = { start: at('11:00', '2026-12-11'), end: at('10:55', DAY) }

describe('parseDuetText', () => {
  it('reads the text, the summaries and the valid requests', () => {
    const text = parseDuetText(raw, DAY)
    expect(text?.script).toEqual({ ayer: ['Migré los modales (#2214)'], hoy: ['Sigo con Tiendas'], necesito: [], source: 'duet' })
    expect(text?.generatedAt).toEqual(at('10:47', DAY))
    expect(text?.topicSummaries).toEqual({ t1: 'Modales migrados' })
    expect(text?.slack?.requests.map((request) => request.title)).toEqual(['Sacar la confirmación'])
  })

  it('works without Slack nor summaries', () => {
    const { slack: _slack, resumenPorTema: _resumen, ...rest } = raw
    expect(parseDuetText(rest, DAY)).toMatchObject({ slack: null, topicSummaries: {} })
  })

  it.each([
    ['another day', { ...raw, dia: '2026-12-11' }],
    ['no date', { ...raw, generado: 'recién' }],
    ['an empty text', { ...raw, ayer: [], hoy: [''], necesito: [] }],
    ['a wrong section', { ...raw, hoy: 'Sigo' }],
    ['nothing', undefined],
  ])('rejects %s', (_name, value) => {
    expect(parseDuetText(value, DAY)).toBeNull()
  })
})

describe('isFreshText', () => {
  const text = parseDuetText(raw, DAY)!

  it('lasts one hour and tolerates a small clock difference', () => {
    expect(isFreshText(text, at('10:55', DAY))).toBe(true)
    expect(isFreshText(text, at('11:47', DAY))).toBe(true)
    expect(isFreshText(text, at('11:48', DAY))).toBe(false)
    expect(isFreshText(text, at('10:43', DAY))).toBe(true)
    expect(isFreshText(text, at('10:41', DAY))).toBe(false)
  })
})

describe('coveringSlack', () => {
  const text = parseDuetText(raw, DAY)

  it('uses the read of Duet only when it starts at or before the wanted range', () => {
    expect(coveringSlack(text, wanted)?.requests).toHaveLength(1)
    expect(coveringSlack(text, { ...wanted, start: at('10:00', '2026-12-11') })).toBeNull()
  })

  it('does not use a read that adds nothing, ends in the future or is missing', () => {
    expect(coveringSlack(text, { ...wanted, start: at('10:46', DAY) })).toBeNull()
    expect(coveringSlack(text, { ...wanted, end: at('10:40', DAY) })).toBeNull()
    expect(coveringSlack(null, wanted)).toBeNull()
  })
})
