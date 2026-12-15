import { randomUUID } from 'node:crypto'
import { link, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { uptime } from 'node:os'
import { join } from 'node:path'
import { RUN_LOCK_POLL_MS, RUN_LOCK_TIMEOUT_MS } from '../domain/thresholds'

export interface RunLockOptions {
  timeoutMs?: number
  pollMs?: number
  isAlive?: (pid: number) => boolean
  bootedAt?: () => number
}

interface LockHolder {
  pid: number | null
  writtenAt: number
}

type HolderCheck = (holder: LockHolder) => boolean

const LOCK_FILE = 'run.lock'
const MS_PER_SECOND = 1000
const TIMEOUT_MESSAGE = 'Otra corrida de Daily sigue en curso: esperé 15 minutos'

const processIsAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

const systemBootedAt = (): number => Date.now() - uptime() * MS_PER_SECOND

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

const readHolder = async (path: string): Promise<LockHolder | null> => {
  try {
    const { mtimeMs } = await stat(path)
    return { pid: await readPid(path), writtenAt: mtimeMs }
  } catch {
    return null
  }
}

const holderCheck =
  (isAlive: (pid: number) => boolean, bootedAt: () => number): HolderCheck =>
  ({ pid, writtenAt }) =>
    pid !== null && writtenAt >= bootedAt() && isAlive(pid)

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

const breakStaleLock = async (lockPath: string, holdsLock: HolderCheck): Promise<void> => {
  const stalePath = uniquePath(lockPath)
  if (!(await moveAside(lockPath, stalePath))) return
  const holder = await readHolder(stalePath)
  if (holder !== null && holdsLock(holder)) await linkIgnoringContention(stalePath, lockPath)
  await rm(stalePath, { force: true })
}

const releaseOwnLock = async (lockPath: string): Promise<void> => {
  if ((await readPid(lockPath)) === process.pid) await rm(lockPath, { force: true })
}

export const withRunLock = async <T>(home: string, task: () => Promise<T>, options: RunLockOptions = {}): Promise<T> => {
  const { timeoutMs = RUN_LOCK_TIMEOUT_MS, pollMs = RUN_LOCK_POLL_MS, isAlive = processIsAlive, bootedAt = systemBootedAt } = options
  const holdsLock = holderCheck(isAlive, bootedAt)
  const lockPath = join(home, LOCK_FILE)
  await mkdir(home, { recursive: true })
  const deadline = Date.now() + timeoutMs

  while (!(await tryAcquire(lockPath))) {
    if (Date.now() >= deadline) throw new Error(TIMEOUT_MESSAGE)
    const holder = await readHolder(lockPath)
    if (holder === null || !holdsLock(holder)) {
      await breakStaleLock(lockPath, holdsLock)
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
