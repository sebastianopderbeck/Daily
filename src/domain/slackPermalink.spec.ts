import { isSlackPermalink } from './slackPermalink'

describe('isSlackPermalink', () => {
  it('acepta un permalink https de un workspace de Slack', () => {
    expect(isSlackPermalink('https://acme.slack.com/archives/C1/p123')).toBe(true)
    expect(isSlackPermalink('https://slack.com/archives/C1/p123')).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'http://x.slack.com/archives/C1/p1',
    'https://evil.com/slack.com',
    'https://evilslack.com/p1',
    'https://slack.com.evil.com/p1',
    'no es una url',
  ])('rechaza %s', (value) => {
    expect(isSlackPermalink(value)).toBe(false)
  })
})
