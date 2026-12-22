import { questionNeighbours, rowNeighbours } from './inboxNeighbours'
import { pendingInbox } from './pendingInbox'
import { at, pendingFile, pendingRequest } from './__fixtures__/builders'

const NOW = at('10:55', '2026-12-21')
const permalinkOf = (n: number): string => `https://acme.slack.com/archives/C1/p${n}`
const requests = [1, 2, 3].map((n) => pendingRequest({ permalink: permalinkOf(n), at: at(`1${n}:00`) }))
const unsure = [4, 5, 6].map((n) => pendingRequest({ permalink: permalinkOf(n), forMe: 'dudoso', at: at(`1${n}:00`) }))
const inbox = pendingInbox(pendingFile({ requests: [...requests, ...unsure] }), {}, NOW)

describe('rowNeighbours', () => {
  it('ordena primero los que siguen y después los anteriores, del más cercano al más lejano', () => {
    expect(rowNeighbours(inbox.groups, permalinkOf(2))).toEqual({ groupId: 'sin-empezar', permalinks: [permalinkOf(3), permalinkOf(1)] })
    expect(rowNeighbours(inbox.groups, permalinkOf(3))).toEqual({ groupId: 'sin-empezar', permalinks: [permalinkOf(2), permalinkOf(1)] })
  })

  it('no tiene vecinos para un pedido que no está en la bandeja', () => {
    expect(rowNeighbours(inbox.groups, permalinkOf(9))).toEqual({ groupId: null, permalinks: [] })
  })
})

describe('questionNeighbours', () => {
  it('ordena las preguntas que siguen y después las anteriores', () => {
    const keys = inbox.questions.map(({ key }) => key)
    expect(questionNeighbours(inbox.questions, keys[0] ?? '')).toEqual([keys[1], keys[2]])
    expect(questionNeighbours(inbox.questions, keys[1] ?? '')).toEqual([keys[2], keys[0]])
  })

  it('no tiene vecinas para una pregunta que no está', () => {
    expect(questionNeighbours(inbox.questions, 'otra')).toEqual([])
  })
})
