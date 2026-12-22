import { parseSlackRead, type SlackReadResult } from './slackReadOutput'

const valid = {
  permalink: 'https://acme.slack.com/archives/D1/p1',
  lugar: 'dm',
  canal: null,
  persona: 'Lu',
  autor: 'Lu',
  hora: '2026-12-11T17:15:00-03:00',
  frase: 'sacalo',
  titulo: 'Sacar la confirmación',
  tipo: 'cambio',
  paraMi: 'seguro',
}

const requestsOf = (result: SlackReadResult | null) => (result?.kind === 'ok' ? result.requests : null)

describe('parseSlackRead', () => {
  it('reports a connector that is not authorized', () => {
    expect(parseSlackRead({ conector: 'no-autorizado', pedidos: [] })).toEqual({ kind: 'sin-conector' })
  })

  it('turns a valid request into a SlackRequest', () => {
    expect(parseSlackRead({ conector: 'ok', pedidos: [valid] })).toEqual({
      kind: 'ok',
      requests: [
        {
          permalink: valid.permalink,
          place: { kind: 'dm', person: 'Lu' },
          author: 'Lu',
          at: new Date('2026-12-11T17:15:00-03:00'),
          quote: 'sacalo',
          title: 'Sacar la confirmación',
          kind: 'cambio',
          forMe: 'seguro',
        },
      ],
    })
  })

  it('drops the requests that cannot be used and keeps the valid one', () => {
    const result = parseSlackRead({
      conector: 'ok',
      pedidos: [{ ...valid, hora: 'ayer' }, { ...valid, lugar: 'canal', canal: null }, valid],
    })
    expect(requestsOf(result)).toHaveLength(1)
  })

  it('keeps channel requests with their channel without the leading #', () => {
    const result = parseSlackRead({ conector: 'ok', pedidos: [{ ...valid, lugar: 'hilo', canal: '#dev', persona: null }] })
    expect(requestsOf(result)?.[0]?.place).toEqual({ kind: 'hilo', channel: 'dev' })
  })

  it('drops a channel request whose channel is only a #', () => {
    const result = parseSlackRead({ conector: 'ok', pedidos: [{ ...valid, lugar: 'canal', canal: '#', persona: null }] })
    expect(requestsOf(result)).toEqual([])
  })

  it.each(['javascript:alert(1)', 'http://x.slack.com/archives/C1/p1', 'https://evil.com/slack.com'])('drops a request whose permalink is %s', (permalink) => {
    const result = parseSlackRead({ conector: 'ok', pedidos: [{ ...valid, permalink }] })
    expect(requestsOf(result)).toEqual([])
  })

  it('keeps a request with a workspace permalink', () => {
    const permalink = 'https://acme.slack.com/archives/C1/p123'
    const result = parseSlackRead({ conector: 'ok', pedidos: [{ ...valid, permalink }] })
    expect(requestsOf(result)?.map((request) => request.permalink)).toEqual([permalink])
  })

  it('reports a read that failed in part', () => {
    expect(parseSlackRead({ conector: 'error', pedidos: [valid] })).toEqual({ kind: 'falla' })
  })

  it('returns null for an unexpected shape', () => {
    expect(parseSlackRead({ pedidos: 'x' })).toBeNull()
    expect(parseSlackRead(null)).toBeNull()
  })
})
