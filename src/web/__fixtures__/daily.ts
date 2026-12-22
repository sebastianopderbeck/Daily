import type { DayFile, PendingFile } from '../../domain/types'
import { DEFAULT_SCHEDULE } from '../../domain/schedule'
import { at, pendingFile, pendingRequest, prTarget, sampleDayFile, sampleWindowFile, topic } from '../../domain/__fixtures__/builders'

export interface DailyPayload {
  generatedAt: string
  repoDir: string
  schedule: unknown
  days: Record<string, unknown>
  windows: Record<string, unknown>
  weeks?: Record<string, unknown>
  landing?: string
  pendientes?: unknown
}

export const wednesday = sampleDayFile({ day: '2026-12-09' })
export const thursday = sampleDayFile({ day: '2026-12-10', topics: [topic({ start: '16:02', end: '17:25', name: 'Modales a la design-kit' })] })
export const friday = sampleDayFile({ day: '2026-12-11', topics: [topic({ start: '10:00', end: '11:30', name: 'Configuración de Tiendas' })] })

const requestAt = (n: number, overrides: Parameters<typeof pendingRequest>[0] = {}) =>
  pendingRequest({ permalink: `https://acme.slack.com/archives/C1/p${n}`, title: `Pedido ${n}`, ...overrides })

export const samplePending: PendingFile = pendingFile({
  requests: [
    requestAt(1),
    requestAt(2),
    requestAt(3, {
      links: [
        {
          id: 'pr-1',
          certainty: 'seguro',
          question: null,
          target: { kind: 'commit', sha: 'abc1234', repo: 'acme/web-app', branch: null, headline: 'Avance', at: at('12:00') },
        },
      ],
    }),
    requestAt(4, { links: [{ id: 'pr-2', certainty: 'seguro', question: null, target: prTarget({ state: 'MERGED', mergedAt: at('13:00') }) }] }),
    requestAt(5, { forMe: 'dudoso' }),
  ],
})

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
  extras: Pick<DailyPayload, 'weeks' | 'landing' | 'pendientes'> = {},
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
