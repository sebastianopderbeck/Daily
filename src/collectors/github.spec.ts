import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { dayRange } from '../domain/days'
import { buildSearchQuery, fetchPullRequests } from './github'
import type { Runner } from './run'

const fixture = readFileSync(join(__dirname, '__fixtures__/github-search.json'), 'utf8')

const runnerReturning = (stdout: string, code = 0, stderr = ''): Runner & { calls: string[][] } => {
  const calls: string[][] = []
  const run = async (cmd: string, args: string[]) => {
    calls.push([cmd, ...args])
    return { code, stdout, stderr }
  }
  return Object.assign(run, { calls })
}

describe('fetchPullRequests', () => {
  it('maps open pull requests with their Monday link', async () => {
    const { open } = await fetchPullRequests({ run: runnerReturning(fixture), ghBin: 'gh', owners: ['acme'], range: dayRange('2026-12-10') })
    expect(open[0]).toMatchObject({
      repo: 'acme/web-app',
      number: 2214,
      mondayItemId: '123',
      reviewDecision: 'REVIEW_REQUIRED',
      branch: 'feat/modals-kit',
      changedFiles: 102,
    })
    expect(open[0]?.createdAt).toEqual(new Date('2026-12-10T20:22:00Z'))
  })

  it('brings the commits of each pull request', async () => {
    const { open } = await fetchPullRequests({ run: runnerReturning(fixture), ghBin: 'gh', owners: ['acme'], range: dayRange('2026-12-10') })
    expect(open[0]?.commits).toEqual([
      { sha: 'aaa', at: new Date('2026-12-10T19:51:00Z'), headline: 'feat: modal de campañas' },
      { sha: 'bbb', at: new Date('2026-12-10T20:09:00Z'), headline: 'feat: modal de cupones' },
    ])
  })

  it('maps the pull requests merged that day', async () => {
    const { mergedToday } = await fetchPullRequests({ run: runnerReturning(fixture), ghBin: 'gh', owners: ['acme'], range: dayRange('2026-12-10') })
    expect(mergedToday[0]?.mergedAt).toEqual(new Date('2026-12-10T15:05:37Z'))
    expect(mergedToday[0]?.mondayItemId).toBeNull()
  })

  it('rejects with the gh error', async () => {
    await expect(
      fetchPullRequests({ run: runnerReturning('', 1, 'gh: not logged in'), ghBin: 'gh', owners: ['acme'], range: dayRange('2026-12-10') }),
    ).rejects.toThrow('gh: not logged in')
  })
})

describe('buildSearchQuery', () => {
  it('searches merges inside the Argentina day', () => {
    expect(buildSearchQuery(dayRange('2026-12-10'), ['acme', 'otra']).merged).toBe(
      'is:pr author:@me merged:2026-12-10T00:00:00-03:00..2026-12-10T23:59:59-03:00 org:acme org:otra',
    )
  })

  it('searches every open pull request', () => {
    expect(buildSearchQuery(dayRange('2026-12-10'), ['Acme']).open).toBe('is:pr author:@me is:open org:Acme')
  })

  it('searches merges inside a window', () => {
    expect(buildSearchQuery({ start: new Date('2026-12-11T14:00:00Z'), end: new Date('2026-12-14T14:00:00Z') }, ['acme']).merged).toBe(
      'is:pr author:@me merged:2026-12-11T11:00:00-03:00..2026-12-14T10:59:59-03:00 org:acme',
    )
  })
})
