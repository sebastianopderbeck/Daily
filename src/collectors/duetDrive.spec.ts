import { DRIVE_CHANGE_TOOLS, DRIVE_READ_TOOLS, DriveNotConnectedError, publishToDrive, readDuetText } from './duetDrive'
import { DUET_READ_TIMEOUT_MS } from '../domain/thresholds'
import type { RunOptions, Runner } from './run'

const recordingRunner = (structured: unknown, code = 0): Runner & { calls: { args: string[]; opts?: RunOptions }[] } => {
  const calls: { args: string[]; opts?: RunOptions }[] = []
  const run: Runner = async (_cmd, args, opts) => {
    calls.push({ args, opts })
    return { code, stdout: JSON.stringify({ is_error: false, structured_output: structured }), stderr: code === 0 ? '' : '/opt/claude falló' }
  }
  return Object.assign(run, { calls })
}

const valueOf = (args: string[], flag: string): string => args[args.indexOf(flag) + 1] ?? ''
const publishParams = { claudeBin: '/opt/claude', folderId: 'carpeta', title: 'daily-sesiones-2026-12-14.json', content: '{"dia":"2026-12-14"}' }
const readParams = { claudeBin: '/opt/claude', folderId: 'carpeta', day: '2026-12-14' }
const texto = { dia: '2026-12-14', generado: '2026-12-14T10:47:00-03:00', ayer: ['Modales'], hoy: [], necesito: [] }

describe('publishToDrive', () => {
  it('can only create files, and asks for one in the folder', async () => {
    const run = recordingRunner({ estado: 'ok' })
    await publishToDrive({ run, ...publishParams })
    const { args = [], opts } = run.calls[0] ?? {}
    expect(valueOf(args, '--allowedTools')).toBe('mcp__claude_ai_Google_Drive__create_file')
    expect(valueOf(args, '--disallowedTools')).toBe(DRIVE_CHANGE_TOOLS.join(','))
    expect(valueOf(args, '--permission-mode')).toBe('dontAsk')
    expect(valueOf(args, '--tools')).toBe('')
    expect(opts?.stdin).toContain('"title": "daily-sesiones-2026-12-14.json"')
    expect(opts?.stdin).toContain('"parentId": "carpeta"')
    expect(opts?.stdin).toContain('<archivo>\n{"dia":"2026-12-14"}\n</archivo>')
  })

  it('fails when Drive is not connected, fails or claude fails', async () => {
    await expect(publishToDrive({ run: recordingRunner({ estado: 'no-autorizado' }), ...publishParams })).rejects.toThrow(DriveNotConnectedError)
    await expect(publishToDrive({ run: recordingRunner({ estado: 'error' }), ...publishParams })).rejects.toThrow('Google Drive falló')
    await expect(publishToDrive({ run: recordingRunner(undefined), ...publishParams })).rejects.toThrow('claude no devolvió el resultado estructurado')
    await expect(publishToDrive({ run: recordingRunner({ estado: 'ok' }, 1), ...publishParams })).rejects.toThrow('claude falló')
  })
})

describe('readDuetText', () => {
  it('can only read, and looks for the file of the day that is mine', async () => {
    const run = recordingRunner({ estado: 'ok', texto })
    expect((await readDuetText({ run, ...readParams }))?.script.ayer).toEqual(['Modales'])
    const { args = [], opts } = run.calls[0] ?? {}
    expect(valueOf(args, '--allowedTools')).toBe(DRIVE_READ_TOOLS.join(','))
    expect(valueOf(args, '--disallowedTools')).toContain('create_file')
    expect(opts?.timeoutMs).toBe(DUET_READ_TIMEOUT_MS)
    expect(opts?.stdin).toContain("title = 'daily-texto-2026-12-14.json' and parentId = 'carpeta' and owner = 'me'")
  })

  it('returns null when there is no file', async () => {
    expect(await readDuetText({ run: recordingRunner({ estado: 'sin-archivo' }), ...readParams })).toBeNull()
  })

  it('fails with a text that is not of that day', async () => {
    const run = recordingRunner({ estado: 'ok', texto: { ...texto, dia: '2026-12-11' } })
    await expect(readDuetText({ run, ...readParams })).rejects.toThrow('el texto de Duet no tiene el formato esperado')
  })
})
