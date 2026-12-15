import { endEntrance, startEntrance } from './entrance'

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
})
