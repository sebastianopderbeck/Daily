import { existsSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { withRunLock } from './runLock'

const TIMEOUT_MESSAGE = 'Otra corrida de Daily sigue en curso: esperé 15 minutos'

describe('withRunLock', () => {
  let home: string
  let lockPath: string

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'daily-lock-'))
    lockPath = join(home, 'run.lock')
  })

  afterEach(async () => {
    await rm(home, { recursive: true, force: true })
  })

  it('runs the task holding the lock with the current pid and removes it afterwards', async () => {
    let contentDuringTask = ''
    const result = await withRunLock(home, async () => {
      contentDuringTask = await readFile(lockPath, 'utf8')
      return 'done'
    })
    expect(result).toBe('done')
    expect(contentDuringTask).toBe(String(process.pid))
    expect(existsSync(lockPath)).toBe(false)
  })

  it('creates the home folder when it does not exist', async () => {
    const nested = join(home, 'nested', '.daily')
    await withRunLock(nested, async () => undefined)
    expect(existsSync(join(nested, 'run.lock'))).toBe(false)
    expect(existsSync(nested)).toBe(true)
  })

  it('runs two overlapping calls one after the other', async () => {
    const events: string[] = []
    let signalAStarted: () => void = () => undefined
    const aStarted = new Promise<void>((resolve) => {
      signalAStarted = resolve
    })
    const run = (name: string, onStart: () => void) =>
      withRunLock(
        home,
        async () => {
          events.push(`${name}-start`)
          onStart()
          await new Promise((resolve) => setTimeout(resolve, 30))
          events.push(`${name}-end`)
        },
        { pollMs: 5, isAlive: () => true },
      )
    const first = run('a', signalAStarted)
    await aStarted
    await Promise.all([first, run('b', () => undefined)])
    expect(events).toEqual(['a-start', 'a-end', 'b-start', 'b-end'])
  })

  it('takes over a lock whose pid is dead', async () => {
    await writeFile(lockPath, '999999')
    const result = await withRunLock(home, async () => 'ok', { isAlive: () => false, pollMs: 5 })
    expect(result).toBe('ok')
    expect(existsSync(lockPath)).toBe(false)
  })

  it('takes over a lock with unreadable content', async () => {
    await writeFile(lockPath, 'not-a-pid')
    const result = await withRunLock(home, async () => 'ok', { isAlive: () => true, pollMs: 5 })
    expect(result).toBe('ok')
  })

  it('rejects with the timeout message when the lock holder stays alive', async () => {
    await writeFile(lockPath, '12345')
    await expect(withRunLock(home, async () => 'never', { isAlive: () => true, timeoutMs: 50, pollMs: 10 })).rejects.toThrow(TIMEOUT_MESSAGE)
    expect(await readFile(lockPath, 'utf8')).toBe('12345')
  })

  it('releases the lock and propagates the error when the task rejects', async () => {
    await expect(
      withRunLock(home, async () => {
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')
    expect(existsSync(lockPath)).toBe(false)
  })

  it('never leaves temp files behind and the lock holds the full pid while the task runs', async () => {
    let filesDuringTask: string[] = []
    await withRunLock(home, async () => {
      filesDuringTask = await readdir(home)
    })
    expect(filesDuringTask).toEqual(['run.lock'])
    expect(await readdir(home)).toEqual([])
  })

  it('leaves no temp files after waiting on a stale lock', async () => {
    await writeFile(lockPath, '')
    await withRunLock(home, async () => undefined, { isAlive: () => true, pollMs: 5 })
    expect(await readdir(home)).toEqual([])
  })

  it('does not remove a lock that now holds another pid when the task finishes', async () => {
    await withRunLock(home, async () => {
      await writeFile(lockPath, '777')
    })
    expect(await readFile(lockPath, 'utf8')).toBe('777')
  })

  it('puts back a live lock found after moving it aside', async () => {
    await writeFile(lockPath, '12345')
    await expect(withRunLock(home, async () => 'never', { isAlive: (pid) => pid === 12345, timeoutMs: 30, pollMs: 5 })).rejects.toThrow(TIMEOUT_MESSAGE)
    expect(await readdir(home)).toEqual(['run.lock'])
  })

  it('takes over a lock written before the system booted even if its pid is alive again', async () => {
    await writeFile(lockPath, '12345')
    const beforeBoot = new Date(Date.now() - 3_600_000)
    await utimes(lockPath, beforeBoot, beforeBoot)
    const result = await withRunLock(home, async () => 'ok', { isAlive: () => true, bootedAt: () => Date.now() - 60_000, timeoutMs: 50, pollMs: 5 })
    expect(result).toBe('ok')
    expect(await readdir(home)).toEqual([])
  })

  it('waits for a live lock written after the system booted', async () => {
    await writeFile(lockPath, '12345')
    await expect(
      withRunLock(home, async () => 'never', { isAlive: () => true, bootedAt: () => Date.now() - 60_000, timeoutMs: 30, pollMs: 5 }),
    ).rejects.toThrow(TIMEOUT_MESSAGE)
    expect(await readFile(lockPath, 'utf8')).toBe('12345')
  })
})
