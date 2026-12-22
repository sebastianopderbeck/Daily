import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DailySchedule, DailyTime } from '../domain/types'
import { DEFAULT_SCHEDULE, parseDailyTime, parseSchedule, scheduleError } from '../domain/schedule'
import { DEFAULT_WEEK_CLOSE } from '../domain/weekClose'

export interface MondayBoardConfig {
  id: string
  groupTitle: string
  statusColumnId: string
  assigneeColumnId: string
  assigneeLabel?: string
}

export interface DailyBinaries {
  bun: string
  gh: string
  git: string
  claude: string
}

export interface SlackConfig {
  channels: string[]
}

export interface DuetConfig {
  folderId: string
}

export interface DailyConfig {
  workOwners: string[]
  workLabel: string
  monday: { boards: MondayBoardConfig[]; inProgressLabel: string }
  binaries: DailyBinaries
  schedule: DailySchedule
  weekClose: DailyTime | null
  slack: SlackConfig | null
  duet: DuetConfig | null
}

type JsonRecord = Record<string, unknown>

const DEFAULT_BINARIES: DailyBinaries = { bun: 'bun', gh: 'gh', git: 'git', claude: 'claude' }
const DRIVE_ID = /^[\w-]+$/
const BOARD_FIELDS = ['id', 'groupTitle', 'statusColumnId', 'assigneeColumnId'] as const

const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value)

const missing = (field: string): Error => new Error(`config.json: falta o es inválido "${field}"`)

const requireString = (record: JsonRecord, field: string, path: string): string => {
  const value = record[field]
  if (typeof value !== 'string' || value.length === 0) throw missing(path)
  return value
}

const parseBoard = (value: unknown, index: number): MondayBoardConfig => {
  if (!isRecord(value)) throw missing(`monday.boards[${index}]`)
  const [id, groupTitle, statusColumnId, assigneeColumnId] = BOARD_FIELDS.map((field) => requireString(value, field, `monday.boards[${index}].${field}`))
  const board = { id: id ?? '', groupTitle: groupTitle ?? '', statusColumnId: statusColumnId ?? '', assigneeColumnId: assigneeColumnId ?? '' }
  return value.assigneeLabel === undefined ? board : { ...board, assigneeLabel: requireString(value, 'assigneeLabel', `monday.boards[${index}].assigneeLabel`) }
}

const parseBinaries = (value: unknown): DailyBinaries => {
  if (!isRecord(value)) return DEFAULT_BINARIES
  const pick = (name: keyof DailyBinaries): string => (typeof value[name] === 'string' && value[name] !== '' ? String(value[name]) : DEFAULT_BINARIES[name])
  return { bun: pick('bun'), gh: pick('gh'), git: pick('git'), claude: pick('claude') }
}

const parseScheduleField = (value: unknown): DailySchedule => {
  if (value === undefined) return DEFAULT_SCHEDULE
  const parsed = parseSchedule(value)
  if ('field' in parsed) throw missing(parsed.field)
  const error = scheduleError(parsed.schedule)
  if (error) throw new Error(`config.json: ${error}`)
  return parsed.schedule
}

const parseWeekClose = (value: unknown): DailyTime | null => {
  if (value === undefined) return DEFAULT_WEEK_CLOSE
  if (value === null) return null
  if (typeof value !== 'string' || parseDailyTime(value) === null) throw missing('weekClose')
  return value
}

const parseSlack = (value: unknown): SlackConfig | null => {
  if (value === undefined || value === null) return null
  const channels = isRecord(value) ? value.channels : undefined
  if (!Array.isArray(channels) || !channels.every((channel) => typeof channel === 'string' && channel.replace(/^#/, '') !== '')) throw missing('slack.channels')
  return { channels: channels.map((channel) => String(channel).replace(/^#/, '')) }
}

const parseDuet = (value: unknown): DuetConfig | null => {
  if (value === undefined || value === null) return null
  const folderId = isRecord(value) ? value.folderId : undefined
  if (typeof folderId !== 'string' || !DRIVE_ID.test(folderId)) throw missing('duet.folderId')
  return { folderId }
}

export const parseConfig = (raw: unknown): DailyConfig => {
  if (!isRecord(raw)) throw missing('raíz')
  const { workOwners, monday } = raw
  if (!Array.isArray(workOwners) || workOwners.length === 0 || !workOwners.every((owner) => typeof owner === 'string')) throw missing('workOwners')
  if (!isRecord(monday) || !Array.isArray(monday.boards)) throw missing('monday.boards')
  return {
    workOwners,
    workLabel: requireString(raw, 'workLabel', 'workLabel'),
    monday: { boards: monday.boards.map(parseBoard), inProgressLabel: requireString(monday, 'inProgressLabel', 'monday.inProgressLabel') },
    binaries: parseBinaries(raw.binaries),
    schedule: parseScheduleField(raw.schedule),
    weekClose: parseWeekClose(raw.weekClose),
    slack: parseSlack(raw.slack),
    duet: parseDuet(raw.duet),
  }
}

export const configPath = (home: string): string => join(home, 'config.json')

export const loadConfig = async (home: string): Promise<DailyConfig> => {
  const path = configPath(home)
  const text = await readFile(path, 'utf8').catch(() => {
    throw new Error(`No encontré ${path}: copiá config.example.json ahí y completalo`)
  })
  return parseConfig(JSON.parse(text))
}
