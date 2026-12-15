import { runViewTransition } from './viewTransition'

describe('runViewTransition', () => {
  afterEach(() => {
    delete document.documentElement.dataset.entrance
  })

  it('ends the entrance on the first navigation', () => {
    document.documentElement.dataset.entrance = ''
    const update = vi.fn()
    runViewTransition('adelante', update)
    expect(document.documentElement.dataset.entrance).toBeUndefined()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('calls the update without view transitions', () => {
    const update = vi.fn()
    runViewTransition('atras', update)
    expect('startViewTransition' in document).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
  })
})
