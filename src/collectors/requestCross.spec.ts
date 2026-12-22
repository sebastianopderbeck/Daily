import type { CrossInput } from '../domain/crossEvidence'
import { crossRequests } from './requestCross'
import type { RunOptions, Runner } from './run'

const input: CrossInput = {
  pedidos: [{ permalink: 'p1', titulo: 'Filtro', frase: null, tipo: 'cambio', hora: '2026-12-10 10:00', vinculos: [{ id: 'monday:2', certeza: 'dudoso' }] }],
  evidencia: [{ id: 'monday:1', tipo: 'monday', nombre: 'Filtros', estado: 'En Desarrollo' }],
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
  structured_output: { vinculos: [{ permalink: 'p1', id: 'monday:1', certeza: 'seguro', pregunta: null }] },
})

describe('crossRequests', () => {
  it('returns the structured output', async () => {
    const result = await crossRequests({ run: recordingRunner(success), claudeBin: 'claude', input, timeoutMs: 45_000 })
    expect(result.vinculos).toEqual([{ permalink: 'p1', id: 'monday:1', certeza: 'seguro', pregunta: null }])
  })

  it('runs claude without tools and with a schema', async () => {
    const run = recordingRunner(success)
    await crossRequests({ run, claudeBin: 'claude', input, timeoutMs: 45_000 })
    const [call] = run.calls
    const args = call?.args ?? []
    expect(args[args.indexOf('--tools') + 1]).toBe('')
    expect(args[args.indexOf('--model') + 1]).toBe('sonnet')
    expect(args).toContain('--strict-mcp-config')
    expect(args[args.indexOf('--permission-mode') + 1]).toBe('dontAsk')
    expect(args).toContain('--json-schema')
    expect(call?.opts?.timeoutMs).toBe(45_000)
    expect(call?.opts?.stdin).toContain('"monday:1"')
  })

  it('sends the existing links with their certainty and lets a doubtful one become sure', async () => {
    const run = recordingRunner(success)
    await crossRequests({ run, claudeBin: 'claude', input, timeoutMs: 45_000 })
    const stdin = run.calls[0]?.opts?.stdin ?? ''
    expect(stdin).toContain('"certeza": "dudoso"')
    expect(stdin).toContain('No repitas los de "vinculos" que ya tiene, salvo para pasar uno "dudoso" a "seguro"')
  })

  it('rejects with the stderr when claude fails', async () => {
    await expect(crossRequests({ run: recordingRunner('', 1), claudeBin: 'claude', input, timeoutMs: 45_000 })).rejects.toThrow('boom')
  })

  it('rejects when the output is invalid', async () => {
    const run = recordingRunner(JSON.stringify({ is_error: false, structured_output: { nada: true } }))
    await expect(crossRequests({ run, claudeBin: 'claude', input, timeoutMs: 45_000 })).rejects.toThrow('claude no devolvió los vínculos')
  })
})
