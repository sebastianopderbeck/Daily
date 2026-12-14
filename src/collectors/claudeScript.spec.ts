import { CLAUDE_TIMEOUT_MS } from '../domain/thresholds'
import { instructionsFor, writeScript, type ScriptInput } from './claudeScript'
import type { RunOptions, Runner } from './run'

const input: ScriptInput = {
  day: '2026-12-10',
  topics: [
    {
      id: 't1',
      name: 'Modales',
      repo: 'acme/web-app',
      branch: 'feat/x',
      start: '16:02',
      end: '17:25',
      prompts: ['migrá los modales'],
      commits: ['feat: modal'],
      prs: ['#2214 Modales (review pendiente)'],
    },
  ],
  openPrs: ['#2214 Modales (review pendiente, 102 archivos)'],
  mondayItems: [{ name: 'Configuración de Tiendas', status: 'En Desarrollo' }],
  ruleNecesito: ['#2214 toca 102 archivos'],
}

const recordingRunner = (stdout: string, code = 0): Runner & { calls: { cmd: string; args: string[]; opts?: RunOptions }[] } => {
  const calls: { cmd: string; args: string[]; opts?: RunOptions }[] = []
  const run = async (cmd: string, args: string[], opts?: RunOptions) => {
    calls.push({ cmd, args, opts })
    return { code, stdout, stderr: code === 0 ? '' : 'boom' }
  }
  return Object.assign(run, { calls })
}

const success = JSON.stringify({
  is_error: false,
  structured_output: { ayer: ['a'], hoy: [], necesito: [], resumenPorTema: [{ id: 't1', resumen: 'r' }] },
})

describe('writeScript', () => {
  it('returns the structured text and the topic summaries', async () => {
    const result = await writeScript({ run: recordingRunner(success), claudeBin: 'claude', input })
    expect(result.script).toEqual({ ayer: ['a'], hoy: [], necesito: [], source: 'claude' })
    expect(result.topicSummaries).toEqual({ t1: 'r' })
  })

  it('runs claude without saving the session and without tools', async () => {
    const run = recordingRunner(success)
    await writeScript({ run, claudeBin: 'claude', input })
    const [call] = run.calls
    const args = call?.args ?? []
    const opts = call?.opts
    expect(args).toContain('--no-session-persistence')
    expect(args[args.indexOf('--tools') + 1]).toBe('')
    expect(args[args.indexOf('--output-format') + 1]).toBe('json')
    expect(opts?.stdin).toContain('"Configuración de Tiendas"')
    expect(opts?.stdin).toContain('"necesito": hasta 4 viñetas')
  })

  it('asks for the day when there is no window', () => {
    expect(instructionsFor(input)).toContain('ese día')
    expect(instructionsFor(input)).toContain('"ayer": hasta 5 viñetas con lo que hice.')
  })

  it('asks for everything since the previous daily in a window', () => {
    const text = instructionsFor({ ...input, ventana: { desde: '2026-12-11 11:00', hasta: '2026-12-14 11:00' } })
    expect(text).toContain('desde la daily anterior ("ventana.desde") hasta esta ("ventana.hasta")')
    expect(text).toContain('"ayer": hasta 5 viñetas con lo que hice desde la daily anterior.')
    expect(text).not.toContain('ese día')
  })

  it('sends the instructions of the input', async () => {
    const run = recordingRunner(success)
    const windowInput = { ...input, ventana: { desde: '2026-12-11 11:00', hasta: '2026-12-14 11:00' } }
    await writeScript({ run, claudeBin: 'claude', input: windowInput })
    expect(run.calls[0]?.opts?.stdin?.startsWith(instructionsFor(windowInput))).toBe(true)
  })

  it('runs claude without MCP servers or slash commands, with a timeout', async () => {
    const run = recordingRunner(success)
    await writeScript({ run, claudeBin: 'claude', input })
    const [call] = run.calls
    expect(call?.args).toContain('--strict-mcp-config')
    expect(call?.args).toContain('--disable-slash-commands')
    expect(call?.opts?.timeoutMs).toBe(CLAUDE_TIMEOUT_MS)
  })

  it('rejects when claude reports an error', async () => {
    await expect(writeScript({ run: recordingRunner(JSON.stringify({ is_error: true, result: 'x' })), claudeBin: 'claude', input })).rejects.toThrow()
  })

  it('rejects when the process fails', async () => {
    await expect(writeScript({ run: recordingRunner('', 1), claudeBin: 'claude', input })).rejects.toThrow('boom')
  })

  it('rejects when the structured output is missing', async () => {
    await expect(writeScript({ run: recordingRunner(JSON.stringify({ is_error: false })), claudeBin: 'claude', input })).rejects.toThrow()
  })
})
