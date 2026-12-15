import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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

  it('runs two simultaneous calls one after the other', async () => {
    const events: string[] = []
    const run = (name: string) =>
      withRunLock(
        home,
        async () => {
          events.push(`${name}-start`)
          await new Promise((resolve) => setTimeout(resolve, 30))
          events.push(`${name}-end`)
        },
        { pollMs: 5, isAlive: () => true },
      )
    await Promise.all([run('a'), run('b')])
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
})
