import { runViewTransition } from './viewTransition'

describe('runViewTransition', () => {
  afterEach(() => {
    delete document.documentElement.dataset.entrance
    Reflect.deleteProperty(document, 'startViewTransition')
    vi.unstubAllGlobals()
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

  it('starts a plain transition where the browser has no transition types', () => {
    const start = vi.fn()
    document.startViewTransition = start
    runViewTransition('adelante', vi.fn())
    expect(start).toHaveBeenCalledWith(expect.any(Function))
  })

  it('starts a typed transition where the browser has transition types', () => {
    vi.stubGlobal(
      'ViewTransition',
      class {
        get types(): Set<string> {
          return new Set()
        }
      },
    )
    const start = vi.fn()
    document.startViewTransition = start
    runViewTransition('atras', vi.fn())
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['atras'] }))
  })
})
