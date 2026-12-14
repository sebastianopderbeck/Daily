import { nodeRunner } from './run'

describe('nodeRunner', () => {
  it('returns the output of the command', async () => {
    expect(await nodeRunner('/bin/echo', ['hola'])).toEqual({ code: 0, stdout: 'hola\n', stderr: '' })
  })

  it('stops a command that takes longer than its timeout', async () => {
    const started = Date.now()
    const result = await nodeRunner('/bin/sleep', ['5'], { timeoutMs: 100 })
    expect(result.code).toBe(124)
    expect(result.stderr).toContain('100 ms')
    expect(Date.now() - started).toBeLessThan(2000)
  })
})
