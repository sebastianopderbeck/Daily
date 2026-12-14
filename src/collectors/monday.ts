import { MONDAY_TIMEOUT_MS } from '../domain/thresholds'
import type { MondayItem } from '../domain/types'
import type { MondayBoardConfig } from './config'
import type { Runner } from './run'

const API_URL = 'https://api.monday.com/v2'
const API_VERSION = '2024-10'
const KEYCHAIN_SERVICE = 'daily-monday'

interface ColumnValue {
  id: string
  text: string | null
  persons_and_teams?: { id: number | string; kind: string }[]
}

interface MondayRawItem {
  id: string
  name: string
  column_values: ColumnValue[]
}

interface MondayGroup {
  id: string
  title: string
  items_page: { items: MondayRawItem[] }
}

interface GraphqlResponse<T> {
  data?: T
  errors?: { message: string }[]
  error_message?: string
}

const ME_QUERY = 'query { me { id account { slug } } }'

const GROUPS_QUERY = `query ($ids: [ID!]) {
  boards(ids: $ids) { id groups { id title } }
}`

const ITEMS_QUERY = `query ($ids: [ID!], $groupIds: [String], $columns: [String!]) {
  boards(ids: $ids) {
    id
    groups(ids: $groupIds) { id title items_page(limit: 500) { items { id name column_values(ids: $columns) { id text ... on PeopleValue { persons_and_teams { id kind } } } } } }
  }
}`

export const readMondayToken = async (run: Runner): Promise<string> => {
  const result = await run('security', ['find-generic-password', '-s', KEYCHAIN_SERVICE, '-w'])
  const token = result.stdout.trim()
  if (result.code !== 0 || token.length === 0) throw new Error(`Falta el token de Monday en el Llavero (servicio ${KEYCHAIN_SERVICE})`)
  return token
}

const query = async <T>(fetchImpl: typeof fetch, token: string, text: string, variables: Record<string, unknown> = {}): Promise<T> => {
  const response = await fetchImpl(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: token, 'API-Version': API_VERSION },
    body: JSON.stringify({ query: text, variables }),
    signal: AbortSignal.timeout(MONDAY_TIMEOUT_MS),
  })
  const payload = (await response.json()) as GraphqlResponse<T>
  const error = payload.errors?.[0]?.message ?? payload.error_message
  if (error) throw new Error(`Monday: ${error}`)
  if (!response.ok || !payload.data) throw new Error(`Monday respondió ${response.status}`)
  return payload.data
}

const isAssignedToMe = (item: MondayRawItem, board: MondayBoardConfig, personId: string): boolean => {
  const column = item.column_values.find((value) => value.id === board.assigneeColumnId)
  if (!column) return false
  if (board.assigneeLabel !== undefined) return (column.text ?? '').trim() === board.assigneeLabel
  return (column.persons_and_teams ?? []).some((entry) => String(entry.id) === personId)
}

const statusOf = (item: MondayRawItem, columnId: string): string => item.column_values.find((column) => column.id === columnId)?.text ?? ''

export const fetchMondayItems = async ({
  token,
  boards,
  fetchImpl = fetch,
}: {
  token: string
  boards: MondayBoardConfig[]
  fetchImpl?: typeof fetch
}): Promise<{ items: MondayItem[]; boardUrl: string | null }> => {
  const { me } = await query<{ me: { id: number | string; account: { slug: string } } }>(fetchImpl, token, ME_QUERY)
  const personId = String(me.id)
  const base = `https://${me.account.slug}.monday.com/boards`
  const perBoard = await Promise.all(
    boards.map(async (board) => {
      const { boards: found } = await query<{ boards: { id: string; groups: { id: string; title: string }[] }[] }>(fetchImpl, token, GROUPS_QUERY, {
        ids: [board.id],
      })
      const groupIds = (found[0]?.groups ?? []).filter((group) => group.title === board.groupTitle).map((group) => group.id)
      if (groupIds.length === 0) return []
      const data = await query<{ boards: { id: string; groups: MondayGroup[] }[] }>(fetchImpl, token, ITEMS_QUERY, {
        ids: [board.id],
        groupIds,
        columns: [board.statusColumnId, board.assigneeColumnId],
      })
      return (data.boards[0]?.groups ?? []).flatMap((group) =>
        group.items_page.items
          .filter((item) => isAssignedToMe(item, board, personId))
          .map((item) => ({
            id: item.id,
            name: item.name,
            status: statusOf(item, board.statusColumnId),
            group: group.title,
            url: `${base}/${board.id}/pulses/${item.id}`,
          })),
      )
    }),
  )
  const [firstBoard] = boards
  return { items: perBoard.flat(), boardUrl: firstBoard ? `${base}/${firstBoard.id}` : null }
}
