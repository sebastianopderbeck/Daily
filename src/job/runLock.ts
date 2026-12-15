import { randomUUID } from 'node:crypto'
import { link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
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

const parsePid = (content: string): number | null => {
  const pid = Number(content.trim())
  return Number.isInteger(pid) && pid > 0 ? pid : null
}

const readPid = async (path: string): Promise<number | null> => {
  try {
    return parsePid(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

const uniquePath = (lockPath: string): string => `${lockPath}.${process.pid}.${randomUUID()}`

const linkIgnoringContention = async (source: string, target: string): Promise<boolean> => {
  try {
    await link(source, target)
    return true
  } catch (error) {
    if (isFileExistsError(error)) return false
    throw error
  }
}

const tryAcquire = async (lockPath: string): Promise<boolean> => {
  const tempPath = uniquePath(lockPath)
  await writeFile(tempPath, String(process.pid))
  try {
    return await linkIgnoringContention(tempPath, lockPath)
  } finally {
    await rm(tempPath, { force: true })
  }
}

const moveAside = async (lockPath: string, stalePath: string): Promise<boolean> => {
  try {
    await rename(lockPath, stalePath)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

const breakStaleLock = async (lockPath: string, isAlive: (pid: number) => boolean): Promise<void> => {
  const stalePath = uniquePath(lockPath)
  if (!(await moveAside(lockPath, stalePath))) return
  const pid = await readPid(stalePath)
  if (pid !== null && isAlive(pid)) await linkIgnoringContention(stalePath, lockPath)
  await rm(stalePath, { force: true })
}

const releaseOwnLock = async (lockPath: string): Promise<void> => {
  if ((await readPid(lockPath)) === process.pid) await rm(lockPath, { force: true })
}

export const withRunLock = async <T>(home: string, task: () => Promise<T>, options: RunLockOptions = {}): Promise<T> => {
  const { timeoutMs = RUN_LOCK_TIMEOUT_MS, pollMs = RUN_LOCK_POLL_MS, isAlive = processIsAlive } = options
  const lockPath = join(home, LOCK_FILE)
  await mkdir(home, { recursive: true })
  const deadline = Date.now() + timeoutMs

  while (!(await tryAcquire(lockPath))) {
    if (Date.now() >= deadline) throw new Error(TIMEOUT_MESSAGE)
    const holder = await readPid(lockPath)
    if (holder === null || !isAlive(holder)) {
      await breakStaleLock(lockPath, isAlive)
      continue
    }
    await sleep(pollMs)
  }

  try {
    return await task()
  } finally {
    await releaseOwnLock(lockPath)
  }
}
