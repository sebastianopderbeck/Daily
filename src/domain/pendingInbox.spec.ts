import { closeKey, forMeKey, linkKey } from './pendingAnswers'
import { pendingBadge, pendingInbox } from './pendingInbox'
import type { Certainty, LinkTarget, PendingRequest, RequestLink } from './types'
import { at, pendingFile, pendingRequest, prTarget } from './__fixtures__/builders'

const NOW = at('10:55', '2026-12-21')
const FRIDAY = '2026-12-18'
const MONDAY = '2026-12-21'

const link = (target: LinkTarget, id: string, certainty: Certainty = 'seguro'): RequestLink => ({ id, certainty, question: null, target })

const mondayTarget: LinkTarget = { kind: 'monday', itemId: '9', name: 'Tooltip con SKU', status: 'Lista Para Desarrollo', url: 'https://x.monday.com/9' }
const topicTarget: LinkTarget = {
  kind: 'tema',
  day: FRIDAY,
  topicId: 't1',
  repo: 'acme/web-app',
  branch: 'feat/x',
  name: 'Sucursales',
  start: at('15:00', FRIDAY),
  end: at('16:40', FRIDAY),
}
const commitTarget: LinkTarget = { kind: 'commit', sha: '7c9e1b0aaaa', repo: 'acme/web-app', branch: 'feat/y', headline: 'filtros', at: at('17:10', FRIDAY) }
const draftPr = prTarget({ number: 57, isDraft: true })
const mergedPr = prTarget({ state: 'MERGED', mergedAt: at('18:00', FRIDAY) })

const request = (id: string, overrides: Partial<PendingRequest>): PendingRequest =>
  pendingRequest({ permalink: `https://acme.slack.com/archives/C1/p${id}`, ...overrides })

const exportBug = request('1', {
  title: 'Exportar baja todo el listado',
  kind: 'bug',
  place: { kind: 'canal', channel: 'soporte-web' },
  author: 'Caro',
  at: at('12:40', FRIDAY),
})
const duplicate = request('2', { title: 'Sacar la confirmación', kind: 'cambio', place: { kind: 'dm', person: 'Lu' }, quote: null, at: at('17:15', FRIDAY) })
const sku = request('3', {
  title: 'Mostrar el SKU',
  kind: 'cambio',
  place: { kind: 'canal', channel: 'producto' },
  at: at('15:02', FRIDAY),
  links: [link(mondayTarget, 'monday:9')],
})
const chat = request('4', {
  title: 'El chat tapa el paginador',
  kind: 'bug',
  place: { kind: 'canal', channel: 'soporte-web' },
  author: 'Pablo',
  at: at('09:50', MONDAY),
  links: [link(mergedPr, 'pr:acme/web-app#421', 'dudoso')],
})
const branches = request('5', {
  title: 'Sucursales sin dirección',
  kind: 'bug',
  place: { kind: 'canal', channel: 'shop-connector' },
  at: at('11:30', FRIDAY),
  links: [link(topicTarget, 'tema:1'), link(draftPr, 'pr:acme/web-app#57'), link(mondayTarget, 'monday:9')],
})
const filters = request('6', {
  title: 'Recordar el último filtro',
  kind: 'cambio',
  place: { kind: 'hilo', channel: 'producto' },
  at: at('14:30', FRIDAY),
  links: [link(commitTarget, 'commit:7c9e1b0aaaa')],
})
const shipped = request('7', { title: 'Corregir el CUIT', kind: 'bug', at: at('10:00', FRIDAY), links: [link(mergedPr, 'pr:acme/web-app#421')] })
const parked = request('8', { title: 'Ruido de otro equipo', kind: 'cambio', forMe: 'dudoso' })

const extra = request('9', { title: 'Extra', kind: 'cambio', at: at('18:30', FRIDAY), links: [link(mergedPr, 'pr:acme/web-app#421')] })
const mockup = [exportBug, duplicate, sku, chat, branches, filters, shipped, extra]
const file = pendingFile({ requests: mockup })

describe('pendingInbox', () => {
  it('arma el encabezado', () => {
    const inbox = pendingInbox(file, {}, NOW)
    expect(inbox.eyebrow).toBe('Slack desde la daily del viernes · analizado 10:55')
    expect(inbox.title).toBe('Qué surgió y falta armar')
    expect(inbox.subtitle).toBe('8 pedidos en Slack · 4 sin empezar · el más viejo, del viernes')
  })

  it('arma los cuatro tiles', () => {
    const { tiles } = pendingInbox(file, {}, NOW)
    expect(tiles.map((tile) => tile.id)).toEqual(['surgieron', 'sin-empezar', 'en-curso', 'hechas'])
    expect(tiles[0]).toMatchObject({ value: '8', detail: '4 bugs · 4 cambios' })
    expect(tiles[1]).toMatchObject({ value: '4', detail: 'El más viejo, del viernes', alert: true })
    expect(tiles[2]).toMatchObject({ value: '2', detail: 'Con sesión, commit o PR abierto' })
    expect(tiles[3]).toMatchObject({ value: '2', detail: 'PR mergeado o cerradas por vos' })
  })

  it('ordena los grupos, omite los vacíos y pone al más viejo primero', () => {
    const { groups } = pendingInbox(file, {}, NOW)
    expect(groups.map((group) => group.id)).toEqual(['sin-empezar', 'en-curso', 'hecho'])
    expect(groups.map((group) => group.collapsible)).toEqual([false, false, true])
    expect(groups[0]?.rows.map((row) => row.title)).toEqual([
      'Exportar baja todo el listado',
      'Mostrar el SKU',
      'Sacar la confirmación',
      'El chat tapa el paginador',
    ])
  })

  it('agrega el grupo de descartados colapsable', () => {
    const answers = { [closeKey(exportBug.permalink)]: 'no-va' }
    const { groups } = pendingInbox(file, answers, NOW)
    expect(groups.at(-1)).toMatchObject({ id: 'descartado', collapsible: true })
    expect(groups.at(-1)?.rows[0]).toMatchObject({ mark: 'descartada por vos', undoKey: closeKey(exportBug.permalink) })
  })

  it('muestra cuándo se pidió', () => {
    const rows = pendingInbox(file, {}, NOW).groups.flatMap((group) => group.rows)
    const friday = rows.find((row) => row.permalink === exportBug.permalink)
    const today = rows.find((row) => row.permalink === chat.permalink)
    expect(friday).toMatchObject({ when: 'Vie 18, 12:40 · hace 2 días', isOld: true })
    expect(today).toMatchObject({ when: 'hoy 09:50', isOld: false })
  })

  it('marca como viejos solo los sin empezar', () => {
    const rows = pendingInbox(file, {}, NOW).groups.flatMap((group) => group.rows)
    const isOldOf = (permalink: string) => rows.find((row) => row.permalink === permalink)?.isOld
    expect(isOldOf(branches.permalink)).toBe(false)
    expect(isOldOf(shipped.permalink)).toBe(false)
    expect(isOldOf(exportBug.permalink)).toBe(true)
  })

  it('muestra quién lo pidió, salvo en un DM con la misma persona', () => {
    const sameDm = request('10', { place: { kind: 'dm', person: 'Lu' }, author: 'Lu', at: at('17:20', FRIDAY) })
    const fromOther = request('11', { place: { kind: 'dm', person: 'Lu' }, author: 'Caro', at: at('17:25', FRIDAY) })
    const rows = pendingInbox(pendingFile({ requests: [exportBug, sameDm, fromOther] }), {}, NOW).groups.flatMap((group) => group.rows)
    const authorOf = (permalink: string) => rows.find((row) => row.permalink === permalink)?.author
    expect(authorOf(exportBug.permalink)).toBe('Caro')
    expect(authorOf(sameDm.permalink)).toBeNull()
    expect(authorOf(fromOther.permalink)).toBe('Caro')
  })

  it('arma la fila con lugar, tipo y frase', () => {
    const row = pendingInbox(file, {}, NOW).groups[0]?.rows[0]
    expect(row).toMatchObject({
      kind: 'bug',
      kindLabel: 'Bug',
      where: '#soporte-web',
      author: 'Caro',
      quote: 'Falta el filtro por fecha',
      closeKey: closeKey(exportBug.permalink),
      canClose: true,
      doubtful: false,
    })
  })

  it('muestra la evidencia de cada fuente', () => {
    const rows = pendingInbox(file, {}, NOW).groups.flatMap((group) => group.rows)
    const evidenceOf = (permalink: string) => rows.find((row) => row.permalink === permalink)?.evidence.map(({ source, text }) => ({ source, text }))
    expect(evidenceOf(sku.permalink)).toEqual([
      { source: 'Monday', text: 'Tooltip con SKU · Lista Para Desarrollo' },
      { source: null, text: 'Sin sesiones ni commits' },
    ])
    expect(evidenceOf(branches.permalink)).toEqual([
      { source: 'Monday', text: 'Tooltip con SKU · Lista Para Desarrollo' },
      { source: 'Claude', text: 'Vie 18 15:00–16:40' },
      { source: 'GitHub', text: '#57 borrador' },
    ])
    expect(evidenceOf(filters.permalink)).toEqual([
      { source: null, text: 'Sin item en Monday' },
      { source: 'GitHub', text: 'commit 7c9e1b0' },
    ])
    expect(evidenceOf(exportBug.permalink)).toEqual([
      { source: null, text: 'Sin item en Monday' },
      { source: null, text: 'Sin sesiones ni commits' },
    ])
  })

  it('muestra el vínculo dudoso sin contestar como pregunta y esconde el contestado', () => {
    const textsOf = (answers: Record<string, string>) =>
      pendingInbox(file, answers, NOW)
        .groups.flatMap((group) => group.rows)
        .find((row) => row.permalink === chat.permalink)
        ?.evidence.map((item) => item.text)
    expect(textsOf({})).toContain('¿#421?')
    expect(textsOf({ [linkKey(chat.permalink, 'pr:acme/web-app#421')]: 'no' })).not.toContain('¿#421?')
  })

  it.each(['hecho', 'no-va'])('no muestra la marca de duda en una fila cerrada con %s', (closure) => {
    const row = pendingInbox(file, { [closeKey(chat.permalink)]: closure }, NOW)
      .groups.flatMap((group) => group.rows)
      .find((candidate) => candidate.permalink === chat.permalink)
    expect(row?.evidence.map((item) => item.text)).toEqual(['Sin item en Monday', 'Sin sesiones ni commits'])
  })

  it('cuenta los pedidos por origen sin empezar', () => {
    expect(pendingInbox(file, {}, NOW).sources).toEqual([
      { label: '#soporte-web', count: 2 },
      { label: '#producto', count: 1 },
      { label: 'Mensajes directos', count: 1 },
    ])
  })

  it('junta las preguntas de los pedidos visibles y de por confirmar', () => {
    const inbox = pendingInbox(pendingFile({ requests: [chat, parked, shipped] }), {}, NOW)
    expect(inbox.questions.map((question) => question.key)).toEqual([forMeKey(parked.permalink), linkKey(chat.permalink, 'pr:acme/web-app#421')])
    expect(inbox.groups.flatMap((group) => group.rows).map((row) => row.permalink)).not.toContain(parked.permalink)
  })

  it('avisa si no hay conector de Slack', () => {
    const slackError = { kind: 'sin-conector' as const, message: 'x' }
    const inbox = pendingInbox(pendingFile({ lastRun: { at: NOW, slackError, crossError: null } }), {}, NOW)
    expect(inbox.notice).toEqual({
      kind: 'sin-conector',
      text: 'No pude leer Slack: el conector de Slack no está autorizado. Conectalo en claude.ai → Configuración → Conectores.',
    })
  })

  it('avisa si la lectura falló', () => {
    const slackError = { kind: 'falla' as const, message: 'timeout' }
    const inbox = pendingInbox(pendingFile({ lastRun: { at: NOW, slackError, crossError: null } }), {}, NOW)
    expect(inbox.notice).toEqual({ kind: 'falla', text: 'No pude leer Slack en esta corrida (timeout). Muestro lo de la corrida anterior.' })
  })

  it('no avisa nada si la corrida salió bien', () => {
    expect(pendingInbox(file, {}, NOW).notice).toBeNull()
  })

  it('dice que no hay nada pendiente cuando no hay pedidos ni preguntas', () => {
    expect(pendingInbox(pendingFile(), {}, NOW).emptyText).toBe('Nada pendiente de Slack desde el viernes 18')
    expect(pendingInbox(file, {}, NOW).emptyText).toBeNull()
  })

  it('arma un nombre de transición válido por pedido', () => {
    const names = pendingInbox(file, {}, NOW).groups.flatMap((group) => group.rows.map((row) => row.transitionName))
    expect(new Set(names).size).toBe(names.length)
    names.forEach((name) => expect(name).toMatch(/^pedido-[a-zA-Z0-9-]+$/))
  })

  it('permite cerrar solo lo que está sin empezar o en curso', () => {
    const { groups } = pendingInbox(file, {}, NOW)
    const canClose = Object.fromEntries(groups.map((group) => [group.id, group.rows.every((row) => row.canClose)]))
    expect(canClose).toEqual({ 'sin-empezar': true, 'en-curso': true, hecho: false })
  })
})

describe('pendingBadge', () => {
  it('cuenta los sin empezar después de aplicar las respuestas', () => {
    expect(pendingBadge(file, {})).toBe(4)
    expect(pendingBadge(file, { [closeKey(exportBug.permalink)]: 'hecho' })).toBe(3)
  })

  it('es cero sin archivo', () => {
    expect(pendingBadge(null, {})).toBe(0)
  })
})
