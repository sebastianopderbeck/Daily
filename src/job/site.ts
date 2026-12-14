import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DailySchedule, DayFile, DayKey } from '../domain/types'
import { decodeDayFile, encodeDayFile, toStoredFile, type StoredDayFile } from '../domain/dayFileCodec'
import { HISTORY_DAYS } from '../domain/thresholds'

const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.json$/

export const dataDir = (home: string): string => join(home, 'data')

export const windowsDir = (home: string): string => join(dataDir(home), 'ventanas')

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

const byDay = (files: DayFile[]): Record<DayKey, StoredDayFile> => Object.fromEntries(files.map((file) => [file.day, toStoredFile(file)]))

export const writeSite = async ({
  home,
  distDir,
  days,
  windows,
  schedule,
  repoDir,
  generatedAt,
}: {
  home: string
  distDir: string
  days: DayFile[]
  windows: DayFile[]
  schedule: DailySchedule
  repoDir: string
  generatedAt: string
}): Promise<string> => {
  const built = await stat(join(distDir, 'index.html')).catch(() => null)
  if (!built) throw new Error(`No encontré ${join(distDir, 'index.html')}: corré "bun run build" en el repo de Daily`)
  const site = siteDir(home)
  await rm(site, { recursive: true, force: true })
  await cp(distDir, site, { recursive: true })
  const payload = { generatedAt, repoDir, schedule, days: byDay(days), windows: byDay(windows) }
  await writeFile(join(site, 'data.js'), `window.__DAILY__ = ${JSON.stringify(payload)}\n`)
  return join(site, 'index.html')
}
