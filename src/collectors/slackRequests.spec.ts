import { SLACK_TIMEOUT_MS } from '../domain/thresholds'
import { at } from '../domain/__fixtures__/builders'
import { SLACK_READ_TOOLS, SLACK_WRITE_TOOLS, SlackNotConnectedError, readSlackRequests } from './slackRequests'
import type { RunOptions, Runner } from './run'

const recordingRunner = (stdout: string, code = 0): Runner & { calls: { cmd: string; args: string[]; opts?: RunOptions }[] } => {
  const calls: { cmd: string; args: string[]; opts?: RunOptions }[] = []
  const run = async (cmd: string, args: string[], opts?: RunOptions) => {
    calls.push({ cmd, args, opts })
    return { code, stdout, stderr: code === 0 ? '' : 'boom' }
  }
  return Object.assign(run, { calls })
}

const pedido = {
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

const success = JSON.stringify({ is_error: false, structured_output: { conector: 'ok', pedidos: [pedido] } })
const range = { start: at('11:00', '2026-12-11'), end: at('10:55', '2026-12-14') }
const params = { claudeBin: 'claude', range, channels: ['dev'], known: ['https://acme.slack.com/archives/C1/p9'] }

describe('readSlackRequests', () => {
  it('returns the requests of the structured output', async () => {
    const result = await readSlackRequests({ run: recordingRunner(success), ...params })
    expect(result).toHaveLength(1)
    expect(result[0]?.title).toBe('Sacar la confirmación')
  })

  it('runs claude with only the read tools of Slack', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    const args = run.calls[0]?.args ?? []
    expect(args).toContain('-p')
    expect(args).toContain('--no-session-persistence')
    expect(args[args.indexOf('--output-format') + 1]).toBe('json')
    expect(args[args.indexOf('--model') + 1]).toBe('sonnet')
    expect(args[args.indexOf('--tools') + 1]).toBe('')
    expect(args[args.indexOf('--allowedTools') + 1]).toBe(SLACK_READ_TOOLS.join(','))
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk')
    expect(args).toContain('--json-schema')
    expect(args).not.toContain('--strict-mcp-config')
  })

  it('has no write tool among the allowed ones', () => {
    SLACK_READ_TOOLS.forEach((tool) => expect(tool).not.toMatch(/send|create|update|add|schedule/))
  })

  it('disallows the write tools of the connector', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    const args = run.calls[0]?.args ?? []
    expect(args[args.indexOf('--disallowedTools') + 1]).toContain('mcp__claude_ai_Slack__slack_send_message')
    expect(SLACK_WRITE_TOOLS).toHaveLength(19)
    SLACK_READ_TOOLS.forEach((tool) => expect(SLACK_WRITE_TOOLS).not.toContain(tool))
  })

  it('sends the range, the channels and the known requests on stdin', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    const stdin = run.calls[0]?.opts?.stdin ?? ''
    expect(stdin).toContain('2026-12-11T11:00:00-03:00')
    expect(stdin).toContain('2026-12-14T10:55:00-03:00')
    expect(stdin).toContain('"dev"')
    expect(stdin).toContain('https://acme.slack.com/archives/C1/p9')
  })

  it('asks to skip the known requests only by permalink', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    const stdin = run.calls[0]?.opts?.stdin ?? ''
    expect(stdin).toContain('Saltá los pedidos que ya están en "conocidos" (por permalink).')
    expect(stdin).not.toContain('por título')
  })

  it('asks to find and read every configured channel in the range', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    const stdin = run.calls[0]?.opts?.stdin ?? ''
    expect(stdin).toContain('slack_search_channels')
    expect(stdin).toContain('slack_read_channel')
    expect(stdin).toContain('slack_read_thread')
  })

  it('asks to answer "error" when a Slack call failed', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    expect(run.calls[0]?.opts?.stdin ?? '').toContain('"conector": "error"')
    expect(run.calls[0]?.args.join(' ')).toContain('"enum":["ok","no-autorizado","error"]')
  })

  it('rejects when Slack failed in part of the read', async () => {
    const stdout = JSON.stringify({ is_error: false, structured_output: { conector: 'error', pedidos: [pedido] } })
    await expect(readSlackRequests({ run: recordingRunner(stdout), ...params })).rejects.toThrow('Slack falló en parte de la lectura')
  })

  it('rejects with the minutes it waited when the read times out', async () => {
    const run: Runner = async () => ({ code: 124, stdout: '', stderr: `/opt/bin/claude no terminó en ${SLACK_TIMEOUT_MS} ms` })
    await expect(readSlackRequests({ run, ...params, claudeBin: '/opt/bin/claude' })).rejects.toThrow(new Error('Slack tardó más de 3 minutos'))
  })

  it('never puts the binary path in the error', async () => {
    const run: Runner = async () => ({ code: 127, stdout: '', stderr: 'spawn /opt/bin/claude ENOENT' })
    await expect(readSlackRequests({ run, ...params, claudeBin: '/opt/bin/claude' })).rejects.toThrow(new Error('spawn claude ENOENT'))
  })

  it('uses the Slack timeout', async () => {
    const run = recordingRunner(success)
    await readSlackRequests({ run, ...params })
    expect(run.calls[0]?.opts?.timeoutMs).toBe(SLACK_TIMEOUT_MS)
  })

  it('rejects when the connector is not authorized', async () => {
    const stdout = JSON.stringify({ is_error: false, structured_output: { conector: 'no-autorizado', pedidos: [] } })
    await expect(readSlackRequests({ run: recordingRunner(stdout), ...params })).rejects.toBeInstanceOf(SlackNotConnectedError)
  })

  it('rejects with the stderr when the process fails', async () => {
    await expect(readSlackRequests({ run: recordingRunner('', 1), ...params })).rejects.toThrow('boom')
  })

  it('rejects when claude reports an error or returns no structured output', async () => {
    await expect(readSlackRequests({ run: recordingRunner(JSON.stringify({ is_error: true })), ...params })).rejects.toThrow()
    await expect(readSlackRequests({ run: recordingRunner(JSON.stringify({ is_error: false })), ...params })).rejects.toThrow()
  })
})
