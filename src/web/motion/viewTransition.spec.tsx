import { runViewTransition } from './viewTransition'

const withTransitionTypes = (): void => {
  vi.stubGlobal(
    'ViewTransition',
    class {
      get types(): Set<string> {
        return new Set()
      }
    },
  )
}

const fakeTransition = (finished: Promise<void> = Promise.resolve()) => ({
  finished,
  ready: Promise.resolve(),
  updateCallbackDone: Promise.resolve(),
  skipTransition: vi.fn(),
  types: new Set<string>(),
})

const buttonUnderPointer = () => {
  const button = document.createElement('button')
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  button.append(icon)
  document.body.append(button)
  document.elementFromPoint = vi.fn(() => icon)
  return button
}

describe('runViewTransition', () => {
  afterEach(() => {
    delete document.documentElement.dataset.entrance
    Reflect.deleteProperty(document, 'startViewTransition')
    Reflect.deleteProperty(document, 'elementFromPoint')
    document.body.replaceChildren()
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
    const start = vi.fn(() => fakeTransition())
    document.startViewTransition = start
    runViewTransition('adelante', vi.fn())
    expect(start).toHaveBeenCalledWith(expect.any(Function))
  })

  it('starts a typed transition where the browser has transition types', () => {
    withTransitionTypes()
    const start = vi.fn(() => fakeTransition())
    document.startViewTransition = start
    runViewTransition('atras', vi.fn())
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['atras'] }))
  })

  it('passes a click during the transition to the control under the pointer', () => {
    withTransitionTypes()
    const { promise: finished, resolve: finish } = Promise.withResolvers<void>()
    const transition = fakeTransition(finished)
    document.startViewTransition = vi.fn(() => transition)
    const button = buttonUnderPointer()
    const onClick = vi.fn()
    button.addEventListener('click', onClick)
    runViewTransition('atras', vi.fn())
    document.documentElement.dispatchEvent(new MouseEvent('click', { clientX: 10, clientY: 20 }))
    expect(transition.skipTransition).toHaveBeenCalledTimes(1)
    expect(document.elementFromPoint).toHaveBeenCalledWith(10, 20)
    expect(onClick).toHaveBeenCalledTimes(1)
    finish()
  })

  it('stops passing clicks once the transition ends', async () => {
    withTransitionTypes()
    const transition = fakeTransition()
    document.startViewTransition = vi.fn(() => transition)
    const onClick = vi.fn()
    buttonUnderPointer().addEventListener('click', onClick)
    runViewTransition('atras', vi.fn())
    await transition.finished
    await Promise.resolve()
    document.documentElement.dispatchEvent(new MouseEvent('click', { clientX: 10, clientY: 20 }))
    expect(transition.skipTransition).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
  })
})
