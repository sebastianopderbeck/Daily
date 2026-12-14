import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { SessionDay, TimeRange } from '../domain/types'
import { parseTranscriptLine, summarizeSessionDay, type TranscriptEvent } from '../domain/transcript'

export interface SessionFile {
  session: SessionDay
  projectDir: string
}

const DAY_MS = 86_400_000
const TIMESTAMP_KEY = '"timestamp":"'

const listDir = async (dir: string): Promise<{ name: string; isDirectory: boolean; isFile: boolean }[]> => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  return entries.map((entry) => ({ name: entry.name, isDirectory: entry.isDirectory(), isFile: entry.isFile() }))
}

const isNearRange = (line: string, from: string, to: string): boolean => {
  const index = line.lastIndexOf(TIMESTAMP_KEY)
  if (index === -1) return true
  const timestamp = line.slice(index + TIMESTAMP_KEY.length, index + TIMESTAMP_KEY.length + 24)
  return timestamp >= from && timestamp <= to
}

const readEvents = async (file: string, range: TimeRange): Promise<TranscriptEvent[]> => {
  const from = new Date(range.start.getTime() - DAY_MS).toISOString()
  const to = new Date(range.end.getTime() + DAY_MS).toISOString()
  const lines = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity })
  const events: TranscriptEvent[] = []
  for await (const line of lines) {
    if (!isNearRange(line, from, to)) continue
    const event = parseTranscriptLine(line)
    if (event) events.push(event)
  }
  return events
}

const sessionFilesOf = async (projectsDir: string, projectDir: string, range: TimeRange): Promise<string[]> => {
  const entries = await listDir(join(projectsDir, projectDir))
  const candidates = entries.filter((entry) => entry.isFile && entry.name.endsWith('.jsonl')).map((entry) => join(projectsDir, projectDir, entry.name))
  const modified = await Promise.all(candidates.map(async (file) => ({ file, mtimeMs: (await stat(file)).mtimeMs })))
  return modified.filter(({ mtimeMs }) => mtimeMs >= range.start.getTime()).map(({ file }) => file)
}

export const readSessionDays = async (projectsDir: string, range: TimeRange): Promise<SessionFile[]> => {
  const projectDirs = (await listDir(projectsDir)).filter((entry) => entry.isDirectory).map((entry) => entry.name)
  const files = (
    await Promise.all(projectDirs.map(async (projectDir) => (await sessionFilesOf(projectsDir, projectDir, range)).map((file) => ({ file, projectDir }))))
  ).flat()
  const sessions = await Promise.all(
    files.map(async ({ file, projectDir }) => {
      const session = summarizeSessionDay(await readEvents(file, range), range)
      return session ? { session, projectDir } : null
    }),
  )
  return sessions.filter((item): item is SessionFile => item !== null)
}
