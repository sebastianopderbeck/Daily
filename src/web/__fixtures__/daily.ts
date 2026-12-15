import type { DayFile } from '../../domain/types'
import { DEFAULT_SCHEDULE } from '../../domain/schedule'
import { at, sampleDayFile, sampleWindowFile, topic } from '../../domain/__fixtures__/builders'

export interface DailyPayload {
  generatedAt: string
  repoDir: string
  schedule: unknown
  days: Record<string, unknown>
  windows: Record<string, unknown>
  weeks?: Record<string, unknown>
  landing?: string
}

export const wednesday = sampleDayFile({ day: '2026-12-09' })
export const thursday = sampleDayFile({ day: '2026-12-10', topics: [topic({ start: '16:02', end: '17:25', name: 'Modales a la design-kit' })] })
export const friday = sampleDayFile({ day: '2026-12-11', topics: [topic({ start: '10:00', end: '11:30', name: 'Configuración de Tiendas' })] })

export const mondayWindow = sampleWindowFile()

export const fridayWindow = sampleWindowFile({
  day: '2026-12-11',
  range: { start: at('11:00', '2026-12-10'), end: at('11:00', '2026-12-11') },
  dailyAt: at('11:00', '2026-12-11'),
})

const byDay = (files: DayFile[]): Record<string, DayFile> => Object.fromEntries(files.map((file) => [file.day, file]))

export const dailyPayload = (
  files: DayFile[] = [thursday, friday],
  generatedAt = '2026-12-14T13:55:00.000Z',
  windows: DayFile[] = [],
  extras: Pick<DailyPayload, 'weeks' | 'landing'> = {},
): DailyPayload =>
  JSON.parse(
    JSON.stringify({ generatedAt, repoDir: '/Users/vos/Daily', schedule: DEFAULT_SCHEDULE, days: byDay(files), windows: byDay(windows), ...extras }),
  ) as DailyPayload

export const installDaily = (payload: Partial<DailyPayload> = dailyPayload()): void => {
  Object.assign(window, { __DAILY__: payload })
}

export const removeDaily = (): void => {
  Reflect.deleteProperty(window, '__DAILY__')
}
