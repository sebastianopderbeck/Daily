import type { DayFile } from './types'

const DATE_KEYS = new Set(['start', 'end', 'at', 'createdAt', 'mergedAt', 'first', 'last'])

export const encodeDayFile = (file: DayFile): string => JSON.stringify(file)

export const reviveDates = (key: string, value: unknown): unknown => (DATE_KEYS.has(key) && typeof value === 'string' ? new Date(value) : value)

export const decodeDayFile = (json: string): DayFile => JSON.parse(json, reviveDates) as DayFile
