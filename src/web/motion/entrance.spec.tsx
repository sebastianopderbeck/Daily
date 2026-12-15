import { endEntrance, endEntranceWhenFinished, startEntrance } from './entrance'

describe('entrance', () => {
  afterEach(endEntrance)

  it('marks the first load so the summary can play its entrance', () => {
    startEntrance()
    expect(document.documentElement).toHaveAttribute('data-entrance')
  })

  it('ends the entrance', () => {
    startEntrance()
    endEntrance()
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
  })

  it('ends the entrance once its animations finish', async () => {
    startEntrance()
    const { promise: finished, resolve } = Promise.withResolvers<void>()
    const ended = endEntranceWhenFinished([{ finished }])
    await Promise.resolve()
    expect(document.documentElement).toHaveAttribute('data-entrance')
    resolve()
    await ended
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
  })

  it('ends the entrance when an animation is canceled', async () => {
    startEntrance()
    await endEntranceWhenFinished([{ finished: Promise.reject(new DOMException('canceled', 'AbortError')) }])
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
  })

  it('ends the entrance right away without animations', async () => {
    startEntrance()
    await endEntranceWhenFinished([])
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
  })
})
