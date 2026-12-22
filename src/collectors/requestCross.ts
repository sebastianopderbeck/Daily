import { parseCrossOutput, type CrossInput, type CrossOutput } from '../domain/crossEvidence'
import type { Runner } from './run'

interface ClaudeJsonOutput {
  is_error?: boolean
  structured_output?: unknown
}

const SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  required: ['vinculos'],
  properties: {
    vinculos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['permalink', 'id', 'certeza', 'pregunta'],
        properties: {
          permalink: { type: 'string' },
          id: { type: 'string' },
          certeza: { type: 'string', enum: ['seguro', 'dudoso'] },
          pregunta: { type: ['string', 'null'] },
        },
      },
    },
  },
})

const crossInstructions = [
  'Cruzá los pedidos de Slack del JSON de abajo ("pedidos") con la evidencia de trabajo ("evidencia": sesiones de Claude Code, commits, PRs e items de Monday).',
  'Reglas:',
  '- Vinculá un pedido con una evidencia solo si trata del mismo cambio o bug. Ante la duda, no lo vincules.',
  '- "certeza": "seguro" solo si es claramente lo mismo; en cualquier otro caso "dudoso".',
  '- Si la evidencia es anterior a la hora del pedido ("hora"), la certeza es "dudoso" y "pregunta" es una pregunta corta, por ejemplo "¿Lo resolvió #421?".',
  '- "pregunta" es null cuando la certeza es "seguro".',
  '- Usá solo ids que aparezcan en "evidencia". No inventes ids.',
  '- Un pedido puede tener varios vínculos o ninguno. No repitas los de "vinculos" que ya tiene, salvo para pasar uno "dudoso" a "seguro" cuando la evidencia ahora muestra claramente que es el mismo cambio.',
  '- Respondé "permalink" tal cual viene en el pedido.',
  '',
  'Entrada:',
].join('\n')

export const crossRequests = async ({
  run,
  claudeBin,
  input,
  timeoutMs,
}: {
  run: Runner
  claudeBin: string
  input: CrossInput
  timeoutMs: number
}): Promise<CrossOutput> => {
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
      '--permission-mode',
      'dontAsk',
      '--json-schema',
      SCHEMA,
    ],
    { stdin: `${crossInstructions}\n${JSON.stringify(input, null, 2)}\n`, timeoutMs },
  )
  if (result.code !== 0) throw new Error(result.stderr.trim() || `claude terminó con código ${result.code}`)
  const output = JSON.parse(result.stdout) as ClaudeJsonOutput
  if (output.is_error) throw new Error('claude devolvió un error')
  const parsed = parseCrossOutput(output.structured_output)
  if (!parsed) throw new Error('claude no devolvió los vínculos')
  return parsed
}
