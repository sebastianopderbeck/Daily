import { mondayPanel } from './mondayPanel'
import { mondayItem, pr, sampleDayFile } from './__fixtures__/builders'

const file = sampleDayFile({
  monday: {
    items: [
      mondayItem({ id: '1', name: 'Tiendas', status: 'En Desarrollo' }),
      mondayItem({ id: '2', name: 'Pagos', status: 'Por hacer' }),
      mondayItem({ id: '3', name: 'Walmart', status: 'Por hacer' }),
      mondayItem({ id: '4', name: 'Modales', status: 'Listo' }),
    ],
    linkedItems: [],
    linkedError: null,
    boardUrl: 'https://x.monday.com/boards/1',
    inProgressLabel: 'En Desarrollo',
    fetchedAt: '',
    error: null,
  },
  pullRequests: { open: [pr({ number: 2212, title: 'Chat flotante' }), pr({ number: 9, isDraft: true })], mergedToday: [], fetchedAt: '', error: null },
})

describe('mondayPanel', () => {
  const panel = mondayPanel(file)

  it('counts items by status in a fixed order', () => {
    expect(panel.segments.map(({ status, count, variant }) => [status, count, variant])).toEqual([
      ['En Desarrollo', 1, 'progress'],
      ['Por hacer', 2, 'neutral'],
      ['Listo', 1, 'done'],
    ])
    expect(panel.segments[1]?.pct).toBe(50)
  })

  it('splits today and what comes next', () => {
    expect(panel.today.map((item) => item.name)).toEqual(['Tiendas'])
    expect(panel.next.map((item) => item.name)).toEqual(['Pagos', 'Walmart'])
  })

  it('warns about pull requests without an item, ignoring drafts', () => {
    expect(panel.missingText).toBe('#2212 (Chat flotante) no tiene item en Monday.')
  })

  it('summarizes many pull requests without an item', () => {
    const open = [2212, 2215, 2216, 2217].map((number) => pr({ number }))
    expect(mondayPanel(sampleDayFile({ pullRequests: { open, mergedToday: [], fetchedAt: '', error: null } })).missingText).toBe(
      '#2212, #2215 y 2 más no tienen item en Monday.',
    )
  })
})
