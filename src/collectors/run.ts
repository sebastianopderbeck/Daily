import { spawn } from 'node:child_process'
import { DEFAULT_RUN_TIMEOUT_MS } from '../domain/thresholds'

export interface RunResult {
  code: number
  stdout: string
  stderr: string
}

export interface RunOptions {
  stdin?: string
  cwd?: string
  timeoutMs?: number
}

export const TIMED_OUT_CODE = 124

export type Runner = (cmd: string, args: string[], opts?: RunOptions) => Promise<RunResult>

export const nodeRunner: Runner = (cmd, args, { stdin, cwd, timeoutMs = DEFAULT_RUN_TIMEOUT_MS } = {}) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] })
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, timeoutMs)
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk))
    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ code: 127, stdout: '', stderr: error.message })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      const output = Buffer.concat(stdout).toString('utf8')
      const errors = Buffer.concat(stderr).toString('utf8')
      if (timedOut) resolve({ code: TIMED_OUT_CODE, stdout: output, stderr: `${cmd} no terminó en ${timeoutMs} ms` })
      else resolve({ code: code ?? 1, stdout: output, stderr: errors })
    })
    child.stdin.on('error', () => undefined)
    child.stdin.end(stdin ?? '')
  })
