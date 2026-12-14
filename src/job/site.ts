import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { DayFile, DayKey } from '../domain/types'
import { decodeDayFile, encodeDayFile } from '../domain/dayFileCodec'
import { HISTORY_DAYS } from '../domain/thresholds'

const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.json$/

export const dataDir = (home: string): string => join(home, 'data')

export const siteDir = (home: string): string => join(home, 'site')

export const writeDayFile = async (home: string, file: DayFile): Promise<void> => {
  await mkdir(dataDir(home), { recursive: true })
  await writeFile(join(dataDir(home), `${file.day}.json`), encodeDayFile(file))
}

export const readRecentDayFiles = async (home: string): Promise<DayFile[]> => {
  const names = await readdir(dataDir(home)).catch(() => [])
  const days = names
    .map((name) => DAY_FILE.exec(name)?.[1])
    .filter((day): day is DayKey => day !== undefined)
    .sort()
    .slice(-HISTORY_DAYS)
  return Promise.all(days.map(async (day) => decodeDayFile(await readFile(join(dataDir(home), `${day}.json`), 'utf8'))))
}

export const writeSite = async ({
  home,
  distDir,
  days,
  generatedAt,
}: {
  home: string
  distDir: string
  days: DayFile[]
  generatedAt: string
}): Promise<string> => {
  const built = await stat(join(distDir, 'index.html')).catch(() => null)
  if (!built) throw new Error(`No encontré ${join(distDir, 'index.html')}: corré "bun run build" en el repo de Daily`)
  const site = siteDir(home)
  await rm(site, { recursive: true, force: true })
  await cp(distDir, site, { recursive: true })
  const payload = { generatedAt, days: Object.fromEntries(days.map((file) => [file.day, file])) }
  await writeFile(join(site, 'data.js'), `window.__DAILY__ = ${JSON.stringify(payload)}\n`)
  return join(site, 'index.html')
}
