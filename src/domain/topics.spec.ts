import { buildTopics, computeStats, isDefaultBranch, topicId } from './topics'
import { at, resolved, session, slice } from './__fixtures__/builders'

const WORK = ['acme']

describe('topicId', () => {
  it('slugs the repo and the branch', () => {
    expect(topicId('acme/web-app', 'feat/modals-kit')).toBe('acme-web-app--feat-modals-kit')
  })
})

describe('isDefaultBranch', () => {
  it('treats main, master, develop, HEAD and missing branches as default', () => {
    expect([null, '', 'HEAD', 'main', 'master', 'develop'].every(isDefaultBranch)).toBe(true)
    expect(isDefaultBranch('feat/x')).toBe(false)
  })
})

describe('buildTopics', () => {
  it('joins the sessions that worked on the same branch', () => {
    const topics = buildTopics(
      [
        resolved('acme/web-app', session('s1', [slice('feat/x', '11:00', '11:30')])),
        resolved('acme/web-app', session('s2', [slice('feat/x', '14:00', '14:20')])),
      ],
      WORK,
    )
    expect(topics).toHaveLength(1)
    expect(topics[0]?.sessionIds).toEqual(['s1', 's2'])
    expect(topics[0]?.activeMs).toBe(50 * 60_000)
  })

  it('names a default-branch topic after its session', () => {
    const topics = buildTopics([resolved('acme/shop-connector', session('s3', [slice('master', '15:13', '16:46')], { title: 'Migrar configuración' }))], WORK)
    expect(topics[0]?.name).toBe('Migrar configuración')
    expect(topics[0]?.id).toBe('acme-shop-connector--s3')
  })

  it('names a branch topic after the session with most prompts on it', () => {
    const topics = buildTopics(
      [
        resolved('acme/web-app', session('s1', [slice('feat/x', '11:00', '11:30', { prompts: 1 })], { title: 'Poco' })),
        resolved('acme/web-app', session('s2', [slice('feat/x', '14:00', '14:20', { prompts: 5 })], { title: 'Mucho' })),
      ],
      WORK,
    )
    expect(topics[0]?.name).toBe('Mucho')
  })

  it('folds the default-branch part of a session into its busiest branch', () => {
    const topics = buildTopics(
      [
        resolved(
          'acme/web-app',
          session('s5', [slice('master', '16:02', '16:10'), slice('feat/modals', '16:11', '17:25', { prompts: 9 })], { title: 'Modales' }),
        ),
      ],
      WORK,
    )
    expect(topics).toHaveLength(1)
    expect(topics[0]?.branch).toBe('feat/modals')
    expect(topics[0]?.prompts).toBe(10)
    expect(topics[0]?.start).toEqual(at('16:02'))
  })

  it('marks repos outside the work owners as not work', () => {
    const topics = buildTopics([resolved('mio/side-project', session('s4', [slice('main', '14:25', '16:24')]))], WORK)
    expect(topics[0]?.isWork).toBe(false)
  })

  it('orders topics by active time', () => {
    const topics = buildTopics(
      [
        resolved('acme/web-app', session('s1', [slice('feat/short', '11:00', '11:10')])),
        resolved('acme/web-app', session('s2', [slice('feat/long', '14:00', '16:00')])),
      ],
      WORK,
    )
    expect(topics.map((topic) => topic.branch)).toEqual(['feat/long', 'feat/short'])
  })
})

describe('computeStats', () => {
  const sessions = [
    resolved('acme/web-app', session('s1', [slice('feat/a', '16:00', '17:00')]), { isWorktree: true }),
    resolved('acme/web-app', session('s2', [slice('feat/b', '16:00', '17:00')])),
    resolved('mio/side-project', session('s3', [slice('main', '14:25', '16:24')])),
  ]
  const stats = computeStats(sessions, buildTopics(sessions, WORK), { waitingReview: 6, mergedToday: 2 })

  it('does not double count parallel sessions', () => {
    expect(stats.activeMs).toBe(60 * 60_000)
  })

  it('counts only work sessions and reports the hidden ones', () => {
    expect(stats.sessions).toBe(2)
    expect(stats.worktreeSessions).toBe(1)
    expect(stats.hiddenSessions).toBe(1)
    expect(stats.hiddenRepos).toEqual(['mio/side-project'])
  })

  it('carries the pull request counts', () => {
    expect(stats.waitingReview).toBe(6)
    expect(stats.mergedToday).toBe(2)
  })
})
