import {
  attachPullRequests,
  isWaitingReview,
  itemsNamedBy,
  missingStoryIds,
  mondayItemFor,
  mondayItemIdFromBody,
  prCommitsWithin,
  prsWithoutItem,
} from './crossref'
import { dayRange } from './days'
import { at, commitsAt, mondayItem, pr, topic } from './__fixtures__/builders'

describe('mondayItemIdFromBody', () => {
  it('reads the item id from the Finishes link', () => {
    expect(mondayItemIdFromBody('Detalle\n[Finishes #1234567890](https://x.monday.com/boards/1/pulses/1234567890)')).toBe('1234567890')
  })

  it('returns null without a link', () => {
    expect(mondayItemIdFromBody('sin link')).toBeNull()
  })
})

describe('attachPullRequests', () => {
  it('matches by repo and branch', () => {
    const topics = [topic({ start: '16:02', end: '17:25', id: 't1', branch: 'feat/x' })]
    const prs = [pr({ number: 1, branch: 'feat/x' }), pr({ number: 2, branch: 'feat/y' }), pr({ number: 3, branch: 'feat/x', repo: 'acme/otro' })]
    expect(
      attachPullRequests(topics, prs)
        .get('t1')
        ?.map((item) => item.number),
    ).toEqual([1])
  })

  it('never matches a default-branch topic', () => {
    const topics = [topic({ start: '15:13', end: '16:46', id: 't2', branch: 'master' })]
    expect(attachPullRequests(topics, [pr({ branch: 'master' })]).get('t2')).toBeUndefined()
  })
})

describe('prsWithoutItem', () => {
  it('flags open and merged pull requests without a Monday link', () => {
    const prs = [pr({ number: 1 }), pr({ number: 2, mondayItemId: '9' }), pr({ number: 3, state: 'MERGED' }), pr({ number: 4, state: 'CLOSED' })]
    expect(prsWithoutItem(prs).map((item) => item.number)).toEqual([1, 3])
  })
})

describe('mondayItemFor', () => {
  it('finds the item linked from any of the pull requests', () => {
    const item = mondayItem({ id: '9' })
    expect(mondayItemFor([pr({ mondayItemId: null }), pr({ mondayItemId: '9' })], [item])).toBe(item)
    expect(mondayItemFor([pr()], [item])).toBeNull()
  })
})

describe('missingStoryIds', () => {
  it('lists once the stories the pull requests name that are not known', () => {
    const prs = [pr({ mondayItemId: '9' }), pr({ mondayItemId: '1' }), pr({ mondayItemId: '9' }), pr()]
    expect(missingStoryIds(prs, [mondayItem({ id: '1' })])).toEqual(['9'])
  })
})

describe('itemsNamedBy', () => {
  it('keeps the items some pull request names', () => {
    const named = mondayItem({ id: '9' })
    expect(itemsNamedBy([pr({ mondayItemId: '9' })], [named, mondayItem({ id: '8' })])).toEqual([named])
  })
})

describe('isWaitingReview', () => {
  it('counts open pull requests that nobody approved or sent back', () => {
    expect(isWaitingReview(pr())).toBe(true)
    expect(isWaitingReview(pr({ reviewDecision: null }))).toBe(true)
    expect(isWaitingReview(pr({ reviewDecision: 'APPROVED' }))).toBe(false)
    expect(isWaitingReview(pr({ reviewDecision: 'CHANGES_REQUESTED' }))).toBe(false)
    expect(isWaitingReview(pr({ isDraft: true }))).toBe(false)
    expect(isWaitingReview(pr({ state: 'MERGED' }))).toBe(false)
  })
})

describe('prCommitsWithin', () => {
  it('keeps the commits of the day once, in order', () => {
    const [early, late] = commitsAt(['16:51', '17:09'])
    const previousDay = { sha: 'old', at: at('16:00', '2026-12-09'), headline: 'viejo' }
    const prs = [
      pr({ commits: [late, previousDay, early].filter((commit) => commit !== undefined) }),
      pr({ number: 2, commits: [late].filter((commit) => commit !== undefined) }),
    ]
    expect(prCommitsWithin(prs, dayRange('2026-12-10')).map((commit) => commit.headline)).toEqual(['commit 16:51', 'commit 17:09'])
  })
})
