import { endEntrance, startEntrance } from './entrance'
import { runRegroupTransition, runViewTransition } from './viewTransition'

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
    endEntrance()
    Reflect.deleteProperty(document, 'startViewTransition')
    Reflect.deleteProperty(document, 'elementFromPoint')
    document.body.replaceChildren()
    vi.unstubAllGlobals()
  })

  it('ends the entrance on the first navigation', () => {
    startEntrance()
    const update = vi.fn()
    runViewTransition('adelante', update)
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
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

const focusScene = () => {
  const heading = document.createElement('h1')
  heading.tabIndex = -1
  const clicked = document.createElement('button')
  const next = document.createElement('button')
  document.body.append(heading, clicked, next)
  clicked.focus()
  return { heading, clicked, next }
}

describe('runRegroupTransition', () => {
  afterEach(() => {
    endEntrance()
    Reflect.deleteProperty(document, 'startViewTransition')
    document.body.replaceChildren()
    vi.unstubAllGlobals()
  })

  it('focuses the given target instead of the heading once the update removed the focused control', () => {
    const { clicked, next } = focusScene()
    runRegroupTransition(
      () => clicked.remove(),
      () => next,
    )
    expect(next).toHaveFocus()
  })

  it('falls back to the heading when the target is not there', () => {
    const { heading, clicked } = focusScene()
    runRegroupTransition(
      () => clicked.remove(),
      () => null,
    )
    expect(heading).toHaveFocus()
  })

  it('focuses the target inside the view transition update', () => {
    withTransitionTypes()
    document.startViewTransition = vi.fn((options?: ViewTransitionUpdateCallback | StartViewTransitionOptions) => {
      if (typeof options === 'object') void options.update?.()
      return fakeTransition()
    })
    const { clicked, next } = focusScene()
    runRegroupTransition(
      () => clicked.remove(),
      () => next,
    )
    expect(next).toHaveFocus()
  })

  it('calls the update right away without view transitions', () => {
    const update = vi.fn()
    runRegroupTransition(update)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('ends the entrance so the moved rows do not replay it', () => {
    startEntrance()
    runRegroupTransition(vi.fn())
    expect(document.documentElement).not.toHaveAttribute('data-entrance')
  })

  it('starts a transition typed as a regroup', () => {
    withTransitionTypes()
    const start = vi.fn(() => fakeTransition())
    document.startViewTransition = start
    runRegroupTransition(vi.fn())
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ types: ['reubica'] }))
  })

  it('starts a plain transition where the browser has no transition types', () => {
    const start = vi.fn(() => fakeTransition())
    document.startViewTransition = start
    runRegroupTransition(vi.fn())
    expect(start).toHaveBeenCalledWith(expect.any(Function))
  })
})
