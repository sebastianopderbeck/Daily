import { readFile, stat, writeFile } from 'node:fs/promises'
import type { DailySchedule } from '../domain/types'
import type { Runner } from '../collectors/run'
import { configPath, loadConfig, type DailyConfig } from '../collectors/config'
import { parseScheduleArgs } from '../domain/schedule'
import { buildPage, reloadAgent, type AgentScheduler } from './launchAgent'
import { readPendingFile, readRecentDayFiles, readRecentWeekSnapshots, readRecentWindowFiles, siteDir, writeSite } from './site'

export interface ScheduleDeps {
  run: Runner
  home: string
  repoDir: string
  distDir: string
  agentsDir?: string
  scheduler?: AgentScheduler
  now: () => Date
}

export interface ScheduleResult {
  schedule: DailySchedule
  changed: boolean
  reloaded: boolean
  siteUpdated: boolean
}

const saveSchedule = async (home: string, schedule: DailySchedule): Promise<void> => {
  const raw = JSON.parse(await readFile(configPath(home), 'utf8')) as Record<string, unknown>
  await writeFile(configPath(home), `${JSON.stringify({ ...raw, schedule }, null, 2)}\n`)
}

const refreshSite = async ({ run, home, repoDir, distDir, now }: ScheduleDeps, { binaries, schedule, slack }: DailyConfig): Promise<boolean> => {
  const site = await stat(siteDir(home)).catch(() => null)
  if (!site) return false
  await buildPage(run, binaries.bun, repoDir)
  const [days, windows, weeks] = await Promise.all([readRecentDayFiles(home), readRecentWindowFiles(home), readRecentWeekSnapshots(home)])
  const pending = slack ? await readPendingFile(home).catch(() => null) : null
  await writeSite({ home, distDir, days, windows, weeks, pending, schedule, repoDir, generatedAt: now().toISOString() })
  return true
}

export const applySchedule = async (deps: ScheduleDeps, args: string[]): Promise<ScheduleResult> => {
  const config = await loadConfig(deps.home)
  if (args.length === 0) return { schedule: config.schedule, changed: false, reloaded: false, siteUpdated: false }
  const schedule = parseScheduleArgs(args, config.schedule)
  await saveSchedule(deps.home, schedule)
  const next = { ...config, schedule }
  const reloaded = await reloadAgent(deps.run, next, { home: deps.home, repoDir: deps.repoDir, agentsDir: deps.agentsDir, scheduler: deps.scheduler })
  const siteUpdated = await refreshSite(deps, next)
  return { schedule, changed: true, reloaded, siteUpdated }
}
