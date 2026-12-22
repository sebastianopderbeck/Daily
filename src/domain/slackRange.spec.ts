import { DEFAULT_SCHEDULE } from './schedule'
import { requestsInRange, slackReadRange } from './slackRange'
import { at, slackRequest } from './__fixtures__/builders'

const now = new Date('2026-12-14T13:55:00Z')

describe('slackReadRange', () => {
  it('starts at the previous daily when nothing was read yet', () => {
    expect(slackReadRange({ readUntil: null, schedule: DEFAULT_SCHEDULE, now })).toEqual({ start: at('11:00', '2026-12-11'), end: now })
  })

  it('starts where the last read ended', () => {
    const readUntil = at('10:50', '2026-12-11')
    expect(slackReadRange({ readUntil, schedule: DEFAULT_SCHEDULE, now })).toEqual({ start: readUntil, end: now })
  })

  it('never goes further back than the lookback limit', () => {
    const readUntil = new Date(now.getTime() - 10 * 24 * 3_600_000)
    expect(slackReadRange({ readUntil, schedule: DEFAULT_SCHEDULE, now }).start).toEqual(new Date(now.getTime() - 7 * 24 * 3_600_000))
  })
})

describe('requestsInRange', () => {
  it('drops the requests from before the start of the range', () => {
    const range = { start: at('11:00', '2026-12-11'), end: now }
    const old = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p1', at: at('10:59', '2026-12-11') })
    const onTime = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p2', at: at('11:00', '2026-12-11') })
    const later = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p3', at: at('09:00', '2026-12-14') })
    expect(requestsInRange([old, onTime, later], range)).toEqual([onTime, later])
  })
})
