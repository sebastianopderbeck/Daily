import { dailyPayload, installDaily, removeDaily } from '../__fixtures__/daily'
import { mondayItem } from '../../domain/__fixtures__/builders'
import { readDaily } from './readDaily'

const snapshot = (takenAt: string) => ({ takenAt, items: [mondayItem()], linkedItems: [] })

describe('readDaily weeks and landing', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {})
  })

  afterEach(() => {
    removeDaily()
    vi.unstubAllGlobals()
  })

  it('revives the snapshot dates', () => {
    const week = { week: '2026-12-14', inicio: snapshot('2026-12-14T13:55:00.000Z'), cierre: snapshot('2026-12-16T13:55:00.000Z') }
    installDaily(dailyPayload(undefined, undefined, undefined, { weeks: { '2026-12-14': week } }))
    const data = readDaily()
    expect(data?.weeks['2026-12-14']?.inicio.takenAt).toEqual(new Date('2026-12-14T13:55:00.000Z'))
    expect(data?.weeks['2026-12-14']?.cierre.takenAt).toBeInstanceOf(Date)
  })

  it('reads the semana landing', () => {
    installDaily(dailyPayload(undefined, undefined, undefined, { landing: 'semana' }))
    expect(readDaily()?.landing).toBe('semana')
  })

  it('leaves weeks empty and landing null when they are missing', () => {
    installDaily(dailyPayload())
    expect(readDaily()).toMatchObject({ weeks: {}, landing: null })
  })

  it('ignores a landing that is not semana', () => {
    installDaily(dailyPayload(undefined, undefined, undefined, { landing: 'otra' }))
    expect(readDaily()?.landing).toBeNull()
  })
})
