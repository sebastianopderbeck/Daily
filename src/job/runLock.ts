import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { RUN_LOCK_POLL_MS, RUN_LOCK_TIMEOUT_MS } from '../domain/thresholds'

export interface RunLockOptions {
  timeoutMs?: number
  pollMs?: number
  isAlive?: (pid: number) => boolean
}

const LOCK_FILE = 'run.lock'
const TIMEOUT_MESSAGE = 'Otra corrida de Daily sigue en curso: esperé 15 minutos'

const processIsAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const isFileExistsError = (error: unknown): boolean => (error as NodeJS.ErrnoException).code === 'EEXIST'

const readHolderPid = async (lockPath: string): Promise<number | null> => {
  try {
    const content = (await readFile(lockPath, 'utf8')).trim()
    const pid = Number(content)
    return Number.isInteger(pid) && pid > 0 ? pid : null
  } catch {
    return null
  }
}

const tryAcquire = async (lockPath: string): Promise<boolean> => {
  try {
    await writeFile(lockPath, String(process.pid), { flag: 'wx' })
    return true
  } catch (error) {
    if (isFileExistsError(error)) return false
    throw error
  }
}

export const withRunLock = async <T>(home: string, task: () => Promise<T>, options: RunLockOptions = {}): Promise<T> => {
  const { timeoutMs = RUN_LOCK_TIMEOUT_MS, pollMs = RUN_LOCK_POLL_MS, isAlive = processIsAlive } = options
  const lockPath = join(home, LOCK_FILE)
  await mkdir(home, { recursive: true })
  const deadline = Date.now() + timeoutMs

  while (!(await tryAcquire(lockPath))) {
    const holder = await readHolderPid(lockPath)
    if (holder === null || !isAlive(holder)) {
      await rm(lockPath, { force: true })
      continue
    }
    if (Date.now() >= deadline) throw new Error(TIMEOUT_MESSAGE)
    await sleep(pollMs)
  }

  try {
    return await task()
  } finally {
    await rm(lockPath, { force: true })
  }
}
