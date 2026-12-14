import { groupCommits } from './commitGroups'
import { commitsAt } from './__fixtures__/builders'

describe('groupCommits', () => {
  it('starts a new group after a gap of 5 minutes or more', () => {
    expect(groupCommits(commitsAt(['16:51', '16:53', '16:57', '17:09'])).map((group) => group.length)).toEqual([3, 1])
  })

  it('sorts commits before grouping', () => {
    expect(groupCommits(commitsAt(['17:09', '16:51']))[0]?.[0]?.headline).toBe('commit 16:51')
  })
})
