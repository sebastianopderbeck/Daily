import { prPanel } from './prPanel'
import { at, hoursAgo, pr, sampleDayFile, topic } from './__fixtures__/builders'

const generatedAt = at('10:55', '2026-12-14')

const file = sampleDayFile({
  generatedAt: generatedAt.toISOString(),
  topics: [topic({ start: '16:02', end: '17:25', branch: 'feat/today' })],
  pullRequests: {
    open: [
      pr({ number: 1, branch: 'feat/old', createdAt: hoursAgo(80, generatedAt) }),
      pr({ number: 2, branch: 'feat/today', createdAt: hoursAgo(18, generatedAt), changedFiles: 102 }),
      pr({ number: 3, branch: 'feat/new', createdAt: hoursAgo(5, generatedAt) }),
      pr({ number: 4, isDraft: true, createdAt: hoursAgo(5, generatedAt) }),
      pr({ number: 5, reviewDecision: 'APPROVED' }),
    ],
    mergedToday: [pr({ number: 431, repo: 'acme/design-kit', state: 'MERGED', mergedAt: at('12:05') })],
    fetchedAt: '',
    error: null,
  },
})

describe('prPanel', () => {
  const panel = prPanel(file)

  it('lists the pull requests of the day first, then the newest', () => {
    expect(panel.waiting.map((item) => item.number)).toEqual([2, 3, 1])
    expect(panel.waitingTotal).toBe(3)
  })

  it('describes repo, size and age, and flags stale reviews', () => {
    expect(panel.waiting[0]).toMatchObject({ meta: 'web-app · 102 archivos · hace 18 h', stale: false })
    expect(panel.waiting[2]).toMatchObject({ meta: 'web-app · hace 3 días', stale: true })
  })

  it('separates drafts and merges', () => {
    expect(panel.drafts.map((item) => item.number)).toEqual([4])
    expect(panel.merged.map((item) => [item.number, item.meta])).toEqual([[431, 'design-kit · 12:05']])
  })

  it('caps the waiting list', () => {
    const many = Array.from({ length: 12 }, (_, index) => pr({ number: 100 + index, createdAt: hoursAgo(index, generatedAt) }))
    const capped = prPanel(sampleDayFile({ generatedAt: generatedAt.toISOString(), pullRequests: { open: many, mergedToday: [], fetchedAt: '', error: null } }))
    expect(capped.waiting).toHaveLength(8)
    expect(capped.waitingTotal).toBe(12)
  })
})
