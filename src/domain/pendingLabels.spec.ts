import { answerAnnouncement, groupHeading, groupToggleLabel } from './pendingLabels'
import { pendingInbox, type InboxGroup } from './pendingInbox'
import { closeKey, forMeKey, linkKey, type PendingAnswers } from './pendingAnswers'
import { at, pendingFile, pendingRequest, prTarget } from './__fixtures__/builders'

const NOW = at('10:55', '2026-12-21')

const waiting = pendingRequest({ permalink: 'https://acme.slack.com/archives/C1/p1' })
const dropped = pendingRequest({ permalink: 'https://acme.slack.com/archives/C1/p2' })
const shipped = (n: number) =>
  pendingRequest({
    permalink: `https://acme.slack.com/archives/C1/p${n}`,
    links: [{ id: `pr-${n}`, certainty: 'seguro', question: null, target: prTarget({ state: 'MERGED', mergedAt: at('13:00') }) }],
  })

const groups = pendingInbox(pendingFile({ requests: [waiting, dropped, shipped(3), shipped(4)] }), { [closeKey(dropped.permalink)]: 'no-va' }, NOW).groups

const groupOf = (id: InboxGroup['id']): InboxGroup => {
  const group = groups.find((candidate) => candidate.id === id)
  if (!group) throw new Error(`Falta el grupo ${id}`)
  return group
}

describe('groupHeading', () => {
  it('suma la cantidad al nombre del grupo', () => {
    expect(groupHeading(groupOf('sin-empezar'))).toBe('Sin empezar · 1')
    expect(groupHeading(groupOf('hecho'))).toBe('Hechas · 2')
  })
})

describe('groupToggleLabel', () => {
  it('ofrece mostrar las hechas con su cantidad y ocultarlas', () => {
    expect(groupToggleLabel(groupOf('hecho'), false)).toBe('Mostrar 2 hechas')
    expect(groupToggleLabel(groupOf('hecho'), true)).toBe('Ocultar hechas')
  })

  it('ofrece mostrar los descartados con su cantidad y ocultarlos', () => {
    expect(groupToggleLabel(groupOf('descartado'), false)).toBe('Mostrar 1 descartados')
    expect(groupToggleLabel(groupOf('descartado'), true)).toBe('Ocultar descartados')
  })
})

describe('answerAnnouncement', () => {
  const unsure = pendingRequest({ permalink: 'https://acme.slack.com/archives/C1/p5', title: 'Pedido dudoso', forMe: 'dudoso' })
  const maybeShipped = pendingRequest({
    permalink: 'https://acme.slack.com/archives/C1/p6',
    title: 'Pedido con PR dudoso',
    links: [{ id: 'pr-6', certainty: 'dudoso', question: null, target: prTarget({ state: 'MERGED', mergedAt: at('13:00') }) }],
  })
  const file = pendingFile({ requests: [waiting, unsure, maybeShipped] })
  const inboxWith = (answers: PendingAnswers) => pendingInbox(file, answers, NOW)
  const announce = (before: PendingAnswers, after: PendingAnswers, permalink: string) => answerAnnouncement(inboxWith(before), inboxWith(after), permalink)

  it('cuenta la marca que dejó el cierre', () => {
    expect(announce({}, { [closeKey(waiting.permalink)]: 'hecho' }, waiting.permalink)).toBe('«Agregar filtro por fecha» marcada por vos')
    expect(announce({}, { [closeKey(waiting.permalink)]: 'no-va' }, waiting.permalink)).toBe('«Agregar filtro por fecha» descartada por vos')
  })

  it('cuenta a qué grupo volvió al deshacer', () => {
    expect(announce({ [closeKey(waiting.permalink)]: 'hecho' }, {}, waiting.permalink)).toBe('«Agregar filtro por fecha» volvió a Sin empezar')
  })

  it('cuenta a qué grupo pasó un pedido confirmado como propio', () => {
    expect(announce({}, { [forMeKey(unsure.permalink)]: 'si' }, unsure.permalink)).toBe('«Pedido dudoso» pasó a Sin empezar')
  })

  it('cuenta que vuelve a Para confirmar al deshacer un no era para vos', () => {
    expect(announce({ [forMeKey(unsure.permalink)]: 'no' }, {}, unsure.permalink)).toBe('«Pedido dudoso» volvió a Para confirmar')
  })

  it('cuenta que sigue en su grupo cuando el vínculo no lo resolvió', () => {
    expect(announce({}, { [linkKey(maybeShipped.permalink, 'pr-6')]: 'no' }, maybeShipped.permalink)).toBe('«Pedido con PR dudoso» sigue en Sin empezar')
  })

  it('no dice nada de un pedido que no está', () => {
    expect(announce({}, {}, 'https://acme.slack.com/archives/C1/p99')).toBeNull()
  })
})
