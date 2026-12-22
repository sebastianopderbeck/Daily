import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DailySchedule, DayFile, DayKey, Landing, MondaySnapshot, PendingFile, WeekSnapshots } from '../domain/types'
import { decodeDayFile, encodeDayFile, reviveDates, toStoredFile, type StoredDayFile } from '../domain/dayFileCodec'
import { decodePendingFile, encodePendingFile } from '../domain/pendingFileCodec'
import { dayKeyOf } from '../domain/days'
import { weekStartOf } from '../domain/weeks'
import { nextWeekSnapshots } from '../domain/weekSnapshots'
import { HISTORY_DAYS } from '../domain/thresholds'

const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.json$/

export const dataDir = (home: string): string => join(home, 'data')

export const windowsDir = (home: string): string => join(dataDir(home), 'ventanas')

export const weeksDir = (home: string): string => join(dataDir(home), 'semanas')

export const pendingPath = (home: string): string => join(dataDir(home), 'pendientes.json')

export const siteDir = (home: string): string => join(home, 'site')

const writeFileIn = async (dir: string, file: DayFile): Promise<void> => {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, `${file.day}.json`), encodeDayFile(file))
}

const readRecentFilesIn = async (dir: string): Promise<DayFile[]> => {
  const names = await readdir(dir).catch(() => [])
  const days = names
    .map((name) => DAY_FILE.exec(name)?.[1])
    .filter((day): day is DayKey => day !== undefined)
    .sort()
    .slice(-HISTORY_DAYS)
  return Promise.all(days.map(async (day) => decodeDayFile(await readFile(join(dir, `${day}.json`), 'utf8'))))
}

export const writeDayFile = async (home: string, file: DayFile): Promise<void> => writeFileIn(dataDir(home), file)

export const writeWindowFile = async (home: string, file: DayFile): Promise<void> => writeFileIn(windowsDir(home), file)

export const readRecentDayFiles = async (home: string): Promise<DayFile[]> => readRecentFilesIn(dataDir(home))

export const readRecentWindowFiles = async (home: string): Promise<DayFile[]> => readRecentFilesIn(windowsDir(home))

const readWeekSnapshots = async (path: string): Promise<WeekSnapshots | null> => {
  const json = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (json === null) return null
  try {
    return JSON.parse(json, reviveDates) as WeekSnapshots
  } catch {
    return null
  }
}

export const readRecentWeekSnapshots = async (home: string): Promise<WeekSnapshots[]> => {
  const dir = weeksDir(home)
  const names = await readdir(dir).catch(() => [])
  const recent = names
    .filter((name) => DAY_FILE.test(name))
    .sort()
    .slice(-(Math.ceil(HISTORY_DAYS / 7) + 1))
  const weeks = await Promise.all(recent.map((name) => readWeekSnapshots(join(dir, name))))
  return weeks.filter((week): week is WeekSnapshots => week !== null)
}

export const readPendingFile = async (home: string): Promise<PendingFile | null> => {
  const json = await readFile(pendingPath(home), 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  return json === null ? null : decodePendingFile(json)
}

export const writePendingFile = async (home: string, file: PendingFile): Promise<void> => {
  await mkdir(dataDir(home), { recursive: true })
  await writeFile(pendingPath(home), encodePendingFile(file))
}

export const recordMondaySnapshot = async (home: string, snapshot: MondaySnapshot): Promise<void> => {
  const dir = weeksDir(home)
  const path = join(dir, `${weekStartOf(dayKeyOf(snapshot.takenAt))}.json`)
  const next = nextWeekSnapshots(await readWeekSnapshots(path), snapshot)
  await mkdir(dir, { recursive: true })
  await writeFile(path, `${JSON.stringify(next, null, 2)}\n`)
}

const byDay = (files: DayFile[]): Record<DayKey, StoredDayFile> => Object.fromEntries(files.map((file) => [file.day, toStoredFile(file)]))

export const writeSite = async ({
  home,
  distDir,
  days,
  windows,
  weeks,
  pending,
  landing,
  schedule,
  repoDir,
  generatedAt,
}: {
  home: string
  distDir: string
  days: DayFile[]
  windows: DayFile[]
  weeks: WeekSnapshots[]
  pending?: PendingFile | null
  landing?: Landing
  schedule: DailySchedule
  repoDir: string
  generatedAt: string
}): Promise<string> => {
  const built = await stat(join(distDir, 'index.html')).catch(() => null)
  if (!built) throw new Error(`No encontré ${join(distDir, 'index.html')}: corré "bun run build" en el repo de Daily`)
  const site = siteDir(home)
  await rm(site, { recursive: true, force: true })
  await cp(distDir, site, { recursive: true })
  const payload = {
    generatedAt,
    repoDir,
    schedule,
    days: byDay(days),
    windows: byDay(windows),
    weeks: Object.fromEntries(weeks.map((week) => [week.week, week])),
    ...(pending ? { pendientes: pending } : {}),
    ...(landing ? { landing } : {}),
  }
  await writeFile(join(site, 'data.js'), `window.__DAILY__ = ${JSON.stringify(payload)}\n`)
  return join(site, 'index.html')
}
