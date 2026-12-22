import { at, commitsAt, mondayItem, pendingRequest, pr, prTarget, slackRequest, topic } from './__fixtures__/builders'
import { buildCrossInput, buildEvidence, extraEvidenceDays, parseCrossOutput, promptsByTopic, proposalsFrom, type CrossOutput } from './crossEvidence'
import { linkIdOf } from './requestLinks'

const work = topic({ id: 't1', start: '16:02', end: '17:25', name: 'Filtro', promptSamples: ['agregá el filtro'], commits: commitsAt(['16:51']) })

describe('buildEvidence', () => {
  it('builds a topic per work topic and skips the rest', () => {
    const idle = topic({ id: 't2', start: '09:00', end: '09:30', isWork: false })
    const evidence = buildEvidence([{ topics: [work, idle], prs: [], items: [] }])
    expect(evidence.get('tema:2026-12-10:t1')).toMatchObject({ kind: 'tema', day: '2026-12-10', topicId: 't1', repo: 'acme/web-app', branch: 'feat/x' })
    expect(evidence.has('tema:2026-12-10:t2')).toBe(false)
  })

  it('builds a commit per topic commit with the repo and branch of the topic', () => {
    const evidence = buildEvidence([{ topics: [work], prs: [], items: [] }])
    expect(evidence.get('commit:sha0')).toMatchObject({ kind: 'commit', repo: 'acme/web-app', branch: 'feat/x', headline: 'commit 16:51' })
  })

  it('builds a pr with the lastCommitAt of the newest commit', () => {
    const withCommits = pr({ commits: commitsAt(['12:00', '15:00', '13:00']) })
    const evidence = buildEvidence([{ topics: [], prs: [withCommits], items: [] }])
    const target = evidence.get('pr:acme/web-app#2214')
    expect(target).toMatchObject({ kind: 'pr', number: 2214, lastCommitAt: at('15:00') })
  })

  it('builds a monday item', () => {
    const evidence = buildEvidence([{ topics: [], prs: [], items: [mondayItem({ id: '9' })] }])
    expect(evidence.get('monday:9')).toMatchObject({ kind: 'monday', itemId: '9', status: 'En Desarrollo' })
  })

  it('keeps the last one when the same id comes from two sources', () => {
    const first = pr({ title: 'viejo' })
    const second = pr({ title: 'nuevo' })
    const evidence = buildEvidence([
      { topics: [], prs: [first], items: [] },
      { topics: [], prs: [second], items: [] },
    ])
    expect(evidence.get('pr:acme/web-app#2214')).toMatchObject({ title: 'nuevo' })
  })
})

describe('buildCrossInput', () => {
  it('formats times as local YYYY-MM-DD HH:MM and lists the existing links with their certainty', () => {
    const target = prTarget()
    const request = pendingRequest({
      at: at('10:00'),
      links: [{ id: linkIdOf(target), certainty: 'seguro', question: null, target }],
    })
    const evidence = buildEvidence([{ topics: [work], prs: [], items: [] }])
    evidence.set(linkIdOf(target), target)
    const input = buildCrossInput([request], evidence, promptsByTopic([{ topics: [work], prs: [], items: [] }]))
    expect(input.pedidos).toEqual([
      {
        permalink: request.permalink,
        titulo: 'Agregar filtro por fecha',
        frase: 'Falta el filtro por fecha',
        tipo: 'cambio',
        hora: '2026-12-10 10:00',
        vinculos: [{ id: 'pr:acme/web-app#421', certeza: 'seguro' }],
      },
    ])
    expect(input.evidencia).toContainEqual({
      id: 'tema:2026-12-10:t1',
      tipo: 'tema',
      repo: 'acme/web-app',
      rama: 'feat/x',
      nombre: 'Filtro',
      prompts: ['agregá el filtro'],
      desde: '2026-12-10 16:02',
      hasta: '2026-12-10 17:25',
    })
    expect(input.evidencia).toContainEqual({
      id: 'pr:acme/web-app#421',
      tipo: 'pr',
      repo: 'acme/web-app',
      numero: 421,
      titulo: 'Filtro por fecha',
      estado: 'abierto',
      rama: null,
    })
  })

  it('labels pr states', () => {
    const states = [prTarget({ number: 1, state: 'MERGED' }), prTarget({ number: 2, isDraft: true }), prTarget({ number: 3, state: 'CLOSED' })]
    const evidence = new Map(states.map((target) => [linkIdOf(target), target]))
    const estados = buildCrossInput([], evidence).evidencia.map((item) => (item.tipo === 'pr' ? item.estado : ''))
    expect(estados).toEqual(['mergeado', 'borrador', 'cerrado'])
  })
})

describe('parseCrossOutput', () => {
  it('drops the links with an invalid certeza', () => {
    const output = parseCrossOutput({
      vinculos: [
        { permalink: 'p', id: 'a', certeza: 'seguro', pregunta: null },
        { permalink: 'p', id: 'b', certeza: 'quizás', pregunta: null },
      ],
    })
    expect(output?.vinculos.map((link) => link.id)).toEqual(['a'])
  })

  it('returns null when the shape is wrong', () => {
    expect(parseCrossOutput(null)).toBeNull()
    expect(parseCrossOutput({ vinculos: 'x' })).toBeNull()
  })
})

describe('proposalsFrom', () => {
  it('drops the ids that are not in the evidence', () => {
    const target = prTarget()
    const evidence = new Map([[linkIdOf(target), target]])
    const output: CrossOutput = {
      vinculos: [
        { permalink: 'p', id: linkIdOf(target), certeza: 'dudoso', pregunta: '¿Lo resolvió #421?' },
        { permalink: 'p', id: 'pr:inventado#1', certeza: 'seguro', pregunta: null },
      ],
    }
    expect(proposalsFrom(output, evidence)).toEqual([{ permalink: 'p', certainty: 'dudoso', question: '¿Lo resolvió #421?', target }])
  })
})

describe('extraEvidenceDays', () => {
  const storedDays = ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']

  it('returns the stored days since the oldest new request that are not covered', () => {
    const incoming = [slackRequest({ at: at('10:00', '2026-12-09') }), slackRequest({ at: at('10:00', '2026-12-10') })]
    expect(extraEvidenceDays({ incoming, coveredDays: ['2026-12-11'], storedDays })).toEqual(['2026-12-09', '2026-12-10'])
  })

  it('returns nothing without new requests', () => {
    expect(extraEvidenceDays({ incoming: [], coveredDays: [], storedDays })).toEqual([])
  })
})
