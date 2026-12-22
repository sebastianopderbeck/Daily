import { formatLocalIso } from '../domain/timezone'
import { parseSlackRead } from '../domain/slackReadOutput'
import { PARTIAL_READ_MESSAGE, slackTimeoutMessage, withoutBinaryPath } from '../domain/slackReadErrors'
import { SLACK_TIMEOUT_MS } from '../domain/thresholds'
import type { SlackRequest, TimeRange } from '../domain/types'
import { TIMED_OUT_CODE, type RunResult, type Runner } from './run'

const SLACK_PREFIX = 'mcp__claude_ai_Slack__'

const prefixed = (names: string[]): string[] => names.map((name) => `${SLACK_PREFIX}${name}`)

export const SLACK_READ_TOOLS: string[] = prefixed([
  'slack_search_public_and_private',
  'slack_read_channel',
  'slack_read_thread',
  'slack_read_user_profile',
  'slack_search_channels',
  'slack_search_users',
])

export const SLACK_WRITE_TOOLS: string[] = prefixed([
  'slack_send_message',
  'slack_send_message_draft',
  'slack_schedule_message',
  'slack_add_reaction',
  'slack_add_list_comment',
  'slack_add_list_record',
  'slack_create_canvas',
  'slack_create_conversation',
  'slack_create_list',
  'slack_create_todo',
  'slack_update_canvas',
  'slack_update_list',
  'slack_update_list_comment',
  'slack_update_list_record',
  'slack_update_todo',
  'slack_pin_message',
  'slack_unpin_message',
  'slack_complete_file_upload',
  'slack_get_file_upload_url',
])

export class SlackNotConnectedError extends Error {
  constructor() {
    super('el conector de Slack de claude.ai no está conectado o no autoriza')
    this.name = 'SlackNotConnectedError'
  }
}

interface ClaudeJsonOutput {
  is_error?: boolean
  structured_output?: unknown
}

const SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  required: ['conector', 'pedidos'],
  properties: {
    conector: { type: 'string', enum: ['ok', 'no-autorizado', 'error'] },
    pedidos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['permalink', 'lugar', 'canal', 'persona', 'autor', 'hora', 'frase', 'titulo', 'tipo', 'paraMi'],
        properties: {
          permalink: { type: 'string' },
          lugar: { type: 'string', enum: ['canal', 'hilo', 'dm'] },
          canal: { type: ['string', 'null'] },
          persona: { type: ['string', 'null'] },
          autor: { type: 'string' },
          hora: { type: 'string' },
          frase: { type: ['string', 'null'] },
          titulo: { type: 'string' },
          tipo: { type: 'string', enum: ['bug', 'cambio'] },
          paraMi: { type: 'string', enum: ['seguro', 'dudoso'] },
        },
      },
    },
  },
})

const INSTRUCTIONS = [
  'Buscá en Slack los pedidos de cambios o bugs que me hicieron en el rango "rango" del JSON de abajo.',
  'Reglas:',
  '- Leé, dentro del rango, mis mensajes directos, las menciones y los hilos donde participé.',
  '- Para cada canal de "canales", buscalo con slack_search_channels y leé sus mensajes del rango con slack_read_channel; para los hilos con pedidos, usá slack_read_thread. En esos canales contá cualquier pedido o bug aunque no me nombren.',
  '- Devolvé solo pedidos de un cambio o de un bug concreto. Nunca charla, avisos ni agradecimientos.',
  '- "frase" es la frase textual del pedido y "titulo" un título corto en castellano.',
  '- "paraMi": "dudoso" cuando en un canal no está claro que el pedido sea para mí; si no, "seguro".',
  '- Saltá los pedidos que ya están en "conocidos" (por permalink).',
  '- "lugar" es "dm", "hilo" o "canal". Para un dm completá "persona"; para un hilo o un canal completá "canal".',
  '- "hora" va en ISO 8601 con zona horaria.',
  '- Si no tenés herramientas de Slack o no te autorizan, devolvé "conector": "no-autorizado" y "pedidos" vacío.',
  '- Si alguna búsqueda o lectura de Slack falló durante la corrida, devolvé "conector": "error".',
  '- Si no, "conector": "ok".',
  '- No escribas nada en Slack: solo leé.',
  '',
  'Entrada:',
].join('\n')

const failureMessage = ({ code, stderr }: RunResult, claudeBin: string): string => {
  if (code === TIMED_OUT_CODE) return slackTimeoutMessage(SLACK_TIMEOUT_MS)
  return withoutBinaryPath(stderr.trim(), claudeBin) || `claude terminó con código ${code}`
}

export const readSlackRequests = async ({
  run,
  claudeBin,
  range,
  channels,
  known,
}: {
  run: Runner
  claudeBin: string
  range: TimeRange
  channels: string[]
  known: string[]
}): Promise<SlackRequest[]> => {
  const input = {
    rango: { desde: formatLocalIso(range.start), hasta: formatLocalIso(range.end) },
    canales: channels,
    conocidos: known,
  }
  const result = await run(
    claudeBin,
    [
      '-p',
      '--no-session-persistence',
      '--disable-slash-commands',
      '--output-format',
      'json',
      '--model',
      'sonnet',
      '--tools',
      '',
      '--allowedTools',
      SLACK_READ_TOOLS.join(','),
      '--permission-mode',
      'dontAsk',
      '--disallowedTools',
      SLACK_WRITE_TOOLS.join(','),
      '--json-schema',
      SCHEMA,
    ],
    { stdin: `${INSTRUCTIONS}\n${JSON.stringify(input, null, 2)}\n`, timeoutMs: SLACK_TIMEOUT_MS },
  )
  if (result.code !== 0) throw new Error(failureMessage(result, claudeBin))
  const output = JSON.parse(result.stdout) as ClaudeJsonOutput
  if (output.is_error) throw new Error('claude devolvió un error')
  const read = parseSlackRead(output.structured_output)
  if (!read) throw new Error('claude no devolvió los pedidos estructurados')
  if (read.kind === 'sin-conector') throw new SlackNotConnectedError()
  if (read.kind === 'falla') throw new Error(PARTIAL_READ_MESSAGE)
  return read.requests
}
