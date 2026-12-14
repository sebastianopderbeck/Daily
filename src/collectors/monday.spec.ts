import { fetchMondayItems, readMondayToken } from './monday'
import type { MondayBoardConfig } from './config'
import type { Runner } from './run'

const peopleBoard: MondayBoardConfig = { id: '427', groupTitle: 'Sprint actual', statusColumnId: 'status', assigneeColumnId: 'people' }
const labelBoard: MondayBoardConfig = {
  id: '427',
  groupTitle: 'Sprint actual',
  statusColumnId: 'status',
  assigneeColumnId: 'dev',
  assigneeLabel: 'Ana P',
}

const person = (id: number) => ({ id: 'people', text: 'x', persons_and_teams: [{ id, kind: 'person' }] })
const dev = (text: string) => ({ id: 'dev', text })
const status = (text: string) => ({ id: 'status', text })

const groupsResponse = {
  data: {
    boards: [
      {
        id: '427',
        groups: [
          { id: 'g1', title: 'Sprint actual' },
          { id: 'g2', title: 'Backlog' },
        ],
      },
    ],
  },
}

const itemsResponse = {
  data: {
    boards: [
      {
        id: '427',
        groups: [
          {
            id: 'g1',
            title: 'Sprint actual',
            items_page: {
              items: [
                { id: '11', name: 'Configuración de Tiendas', column_values: [status('En Desarrollo'), person(7), dev('Ana P')] },
                { id: '12', name: 'De otra persona', column_values: [status('En Desarrollo'), person(99), dev('Lucas C')] },
              ],
            },
          },
        ],
      },
    ],
  },
}

const fakeFetch = (onItems: unknown = itemsResponse, requestedGroups: string[][] = []): typeof fetch =>
  (async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { query: string; variables: { groupIds?: string[] } }
    if (body.query.includes('me {')) return new Response(JSON.stringify({ data: { me: { id: 7, account: { slug: 'acme' } } } }), { status: 200 })
    if (body.query.includes('items_page')) {
      requestedGroups.push(body.variables.groupIds ?? [])
      return new Response(JSON.stringify(onItems), { status: 200 })
    }
    return new Response(JSON.stringify(groupsResponse), { status: 200 })
  }) as typeof fetch

describe('fetchMondayItems', () => {
  it('keeps my items of the configured group by people column', async () => {
    const { items, boardUrl } = await fetchMondayItems({ token: 't', boards: [peopleBoard], fetchImpl: fakeFetch() })
    expect(items).toEqual([
      { id: '11', name: 'Configuración de Tiendas', status: 'En Desarrollo', group: 'Sprint actual', url: 'https://acme.monday.com/boards/427/pulses/11' },
    ])
    expect(boardUrl).toBe('https://acme.monday.com/boards/427')
  })

  it('keeps my items by the label of an assignee column', async () => {
    const { items } = await fetchMondayItems({ token: 't', boards: [labelBoard], fetchImpl: fakeFetch() })
    expect(items.map((item) => item.name)).toEqual(['Configuración de Tiendas'])
  })

  it('only asks for the items of the configured group', async () => {
    const requested: string[][] = []
    await fetchMondayItems({ token: 't', boards: [peopleBoard], fetchImpl: fakeFetch(itemsResponse, requested) })
    expect(requested).toEqual([['g1']])
  })

  it('gives up on a response that takes too long', async () => {
    const signals: unknown[] = []
    const inner = fakeFetch()
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      signals.push(init?.signal)
      return inner(url, init)
    }) as typeof fetch
    await fetchMondayItems({ token: 't', boards: [peopleBoard], fetchImpl })
    expect(signals.length).toBeGreaterThan(0)
    expect(signals.every((signal) => signal instanceof AbortSignal)).toBe(true)
  })

  it('returns nothing when the group does not exist', async () => {
    const { items } = await fetchMondayItems({ token: 't', boards: [{ ...peopleBoard, groupTitle: 'Otro' }], fetchImpl: fakeFetch() })
    expect(items).toEqual([])
  })

  it('rejects with the first API error', async () => {
    await expect(fetchMondayItems({ token: 't', boards: [peopleBoard], fetchImpl: fakeFetch({ errors: [{ message: 'Not Authenticated' }] }) })).rejects.toThrow(
      'Not Authenticated',
    )
  })
})

describe('readMondayToken', () => {
  it('reads the token from the keychain', async () => {
    const run: Runner = async () => ({ code: 0, stdout: 'abc123\n', stderr: '' })
    expect(await readMondayToken(run)).toBe('abc123')
  })

  it('explains how to store the token when it is missing', async () => {
    const run: Runner = async () => ({ code: 44, stdout: '', stderr: 'not found' })
    await expect(readMondayToken(run)).rejects.toThrow('Falta el token de Monday en el Llavero (servicio daily-monday)')
  })
})
