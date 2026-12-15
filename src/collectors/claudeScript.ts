import { CLAUDE_TIMEOUT_MS } from '../domain/thresholds'
import type { DailyScript } from '../domain/types'
import type { ScriptInput } from '../domain/scriptInput'
import type { Runner } from './run'

export type { ScriptInput } from '../domain/scriptInput'

interface StructuredScript {
  ayer: string[]
  hoy: string[]
  necesito: string[]
  resumenPorTema: { id: string; resumen: string }[]
}

interface ClaudeJsonOutput {
  is_error?: boolean
  structured_output?: StructuredScript
}

const stringList = { type: 'array', items: { type: 'string' } }

const SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  required: ['ayer', 'hoy', 'necesito', 'resumenPorTema'],
  properties: {
    ayer: stringList,
    hoy: stringList,
    necesito: stringList,
    resumenPorTema: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'resumen'],
        properties: { id: { type: 'string' }, resumen: { type: 'string' } },
      },
    },
  },
})

const DAY_INTRO = 'Armá el guion de mi daily de mañana a partir del JSON de abajo, que resume lo que hice con Claude Code ese día.'
const WINDOW_INTRO =
  'Armá el guion de mi daily a partir del JSON de abajo, que resume lo que hice con Claude Code desde la daily anterior ("ventana.desde") hasta esta ("ventana.hasta").'
const DAY_AYER = '- "ayer": hasta 5 viñetas con lo que hice.'
const WINDOW_AYER = '- "ayer": hasta 5 viñetas con lo que hice desde la daily anterior.'

export const instructionsFor = (input: ScriptInput): string =>
  [
    input.ventana ? WINDOW_INTRO : DAY_INTRO,
    'Reglas:',
    '- Escribí en primera persona y en español rioplatense, una línea por viñeta.',
    input.ventana ? WINDOW_AYER : DAY_AYER,
    '- Usá solo hechos presentes en la entrada. Citá el número de PR (#1234) cuando exista. No inventes nada.',
    '- "hoy": sale de los items de Monday en desarrollo y de los PRs en borrador.',
    '- "necesito": hasta 4 viñetas que parten de "ruleNecesito". Agrupá los PRs parecidos y priorizá los de los temas del día. Podés reformularlo, pero no agregues pedidos nuevos.',
    '- "resumenPorTema": para cada tema, por su "id", un resumen de 1 o 2 oraciones de lo que se hizo.',
    '',
    'Entrada:',
  ].join('\n')

const isStructuredScript = (value: unknown): value is StructuredScript => {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return ['ayer', 'hoy', 'necesito', 'resumenPorTema'].every((key) => Array.isArray(candidate[key]))
}

export const writeScript = async ({
  run,
  claudeBin,
  input,
}: {
  run: Runner
  claudeBin: string
  input: ScriptInput
}): Promise<{ script: DailyScript; topicSummaries: Record<string, string> }> => {
  const result = await run(
    claudeBin,
    [
      '-p',
      '--no-session-persistence',
      '--strict-mcp-config',
      '--disable-slash-commands',
      '--output-format',
      'json',
      '--model',
      'sonnet',
      '--tools',
      '',
      '--json-schema',
      SCHEMA,
    ],
    { stdin: `${instructionsFor(input)}\n${JSON.stringify(input, null, 2)}\n`, timeoutMs: CLAUDE_TIMEOUT_MS },
  )
  if (result.code !== 0) throw new Error(result.stderr.trim() || `claude terminó con código ${result.code}`)
  const output = JSON.parse(result.stdout) as ClaudeJsonOutput
  if (output.is_error) throw new Error('claude devolvió un error')
  const structured = output.structured_output
  if (!isStructuredScript(structured)) throw new Error('claude no devolvió el texto estructurado')
  return {
    script: { ayer: structured.ayer, hoy: structured.hoy, necesito: structured.necesito, source: 'claude' },
    topicSummaries: Object.fromEntries(structured.resumenPorTema.map(({ id, resumen }) => [id, resumen])),
  }
}
