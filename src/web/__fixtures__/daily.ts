import type { DayFile } from '../../domain/types'
import { sampleDayFile, topic } from '../../domain/__fixtures__/builders'

export interface DailyPayload {
  generatedAt: string
  days: Record<string, unknown>
}

const thursday = sampleDayFile({ day: '2026-12-10', topics: [topic({ start: '16:02', end: '17:25', name: 'Modales a la design-kit' })] })
const friday = sampleDayFile({ day: '2026-12-11', topics: [topic({ start: '10:00', end: '11:30', name: 'Configuración de Tiendas' })] })

export const dailyPayload = (files: DayFile[] = [thursday, friday], generatedAt = '2026-12-14T13:55:00.000Z'): DailyPayload =>
  JSON.parse(JSON.stringify({ generatedAt, days: Object.fromEntries(files.map((file) => [file.day, file])) })) as DailyPayload

export const installDaily = (payload: DailyPayload | undefined = dailyPayload()): void => {
  Object.assign(window, { __DAILY__: payload })
}

export const removeDaily = (): void => {
  Reflect.deleteProperty(window, '__DAILY__')
}
