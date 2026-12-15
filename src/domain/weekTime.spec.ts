import { sampleDayFile, topicOn } from './__fixtures__/builders'
import { repoShares, repoTone, weekTimeChart, weekWorkMs } from './weekTime'

const files = [
  sampleDayFile({
    day: '2026-12-07',
    topics: [
      topicOn('2026-12-07', '09:00', '11:00', { id: 'a', repo: 'acme/web-app' }),
      topicOn('2026-12-07', '10:00', '11:00', { id: 'b', repo: 'acme/design-kit' }),
    ],
  }),
  sampleDayFile({
    day: '2026-12-08',
    topics: [
      topicOn('2026-12-08', '09:00', '10:00', { id: 'c', repo: 'acme/web-app' }),
      topicOn('2026-12-08', '12:00', '13:00', { id: 'd', repo: 'mio/side-project', isWork: false }),
    ],
  }),
]

describe('repoTone', () => {
  it('cycles work repos over three tones', () => {
    expect([0, 1, 2, 3].map((index) => repoTone(index, true))).toEqual(['repo1', 'repo2', 'repo3', 'repo1'])
  })

  it('gives other repos the other tone', () => {
    expect(repoTone(5, false)).toBe('other')
  })
})

describe('weekTimeChart', () => {
  it('builds one bar per weekday', () => {
    const { bars } = weekTimeChart(files, '2026-12-07', false)
    expect(bars.map((bar) => `${bar.id} ${bar.total} ${Math.round(bar.fillPct)}`)).toEqual([
      'lun 2 h 100',
      'mar 1 h 50',
      'mie — 0',
      'jue — 0',
      'vie — 0',
      'sab — 0',
      'dom — 0',
    ])
    expect(bars[0]?.slices.map((slice) => `${slice.repo} ${slice.tone} ${Math.round(slice.pct)}`)).toEqual([
      'acme/web-app repo1 67',
      'acme/design-kit repo2 33',
    ])
    expect(bars[0]).toMatchObject({ label: 'Lun 7', hasWork: true, isWeekend: false })
    expect(bars[2]).toMatchObject({ hasWork: false, slices: [] })
  })

  it('averages only the days with work', () => {
    expect(weekTimeChart(files, '2026-12-07', false)).toMatchObject({ averageLabel: 'prom. 1 h 30 m', averagePct: 75 })
  })

  it('adds other repos only when asked', () => {
    expect(weekTimeChart(files, '2026-12-07', true).legend.at(-1)).toEqual({ repo: 'mio/side-project', repoName: 'side-project', tone: 'other' })
    expect(weekTimeChart(files, '2026-12-07', false).legend).toHaveLength(2)
  })

  it('has no average and empty bars when nothing was done', () => {
    const chart = weekTimeChart([], '2026-12-07', false)
    expect(chart).toMatchObject({ averagePct: null, averageLabel: null, legend: [] })
    expect(chart.bars.every((bar) => bar.fillPct === 0)).toBe(true)
  })
})

describe('repoShares', () => {
  it('shares the week by repo', () => {
    expect(repoShares(files, false).map((share) => `${share.repoName} ${share.time} ${share.pctLabel}`)).toEqual(['web-app 3 h 75 %', 'design-kit 1 h 25 %'])
  })

  it('rounds the shares so they add up to 100', () => {
    const even = sampleDayFile({
      day: '2026-12-07',
      topics: [
        topicOn('2026-12-07', '09:00', '10:00', { id: 'a', repo: 'acme/web-app' }),
        topicOn('2026-12-07', '10:00', '11:00', { id: 'b', repo: 'acme/design-kit' }),
        topicOn('2026-12-07', '11:00', '12:00', { id: 'c', repo: 'acme/api' }),
      ],
    })
    expect(repoShares([even], false).map((share) => share.pct)).toEqual([34, 33, 33])
    expect(repoShares([even], false).map((share) => share.pctLabel)).toEqual(['34 %', '33 %', '33 %'])
  })

  it('includes other repos when asked', () => {
    expect(repoShares(files, true).at(-1)).toMatchObject({ repo: 'mio/side-project', tone: 'other', time: '1 h' })
  })
})

describe('weekWorkMs', () => {
  it('sums the work time of the days', () => {
    const days = [
      sampleDayFile({ day: '2026-12-07', stats: { ...sampleDayFile().stats, activeMs: 3_600_000 } }),
      sampleDayFile({ day: '2026-12-08', stats: { ...sampleDayFile().stats, activeMs: 1_800_000 } }),
    ]
    expect(weekWorkMs(days)).toBe(5_400_000)
  })
})
