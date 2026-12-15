import type { Runner } from '../../collectors/run'

interface RecordedCall {
  cmd: string
  args: string[]
}

export const recordingRunner = (failing?: string): Runner & { calls: RecordedCall[] } => {
  const calls: RecordedCall[] = []
  const run: Runner = async (cmd, args) => {
    calls.push({ cmd, args })
    return { code: cmd === failing ? 1 : 0, stdout: '', stderr: '' }
  }
  return Object.assign(run, { calls })
}
