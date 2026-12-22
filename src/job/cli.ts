import { fileURLToPath } from 'node:url'
import { loadConfig, type DailyConfig } from '../collectors/config'
import { claudeProjectsDir, dailyHome } from '../collectors/paths'
import { nodeRunner } from '../collectors/run'
import { readSessionDays } from '../collectors/sessions'
import { commitsOn, createRepoResolver } from '../collectors/git'
import { fetchPullRequests } from '../collectors/github'
import { fetchMondayItems, fetchMondayItemsByIds, readMondayToken, readMondayTokenFile } from '../collectors/monday'
import { currentPlatform } from '../collectors/platform'
import { writeScript } from '../collectors/claudeScript'
import { readSlackRequests } from '../collectors/slackRequests'
import { crossRequests } from '../collectors/requestCross'
import { publishToDrive, readDuetText } from '../collectors/duetDrive'
import { parseCliArgs, type CliArgs } from './args'
import { runDaily, type DailyDeps } from './runDaily'
import { runWeekClose, skipsLateWeekClose } from './runWeekClose'
import { runDuet } from './runDuet'
import { withRunLock } from './runLock'
import { installAgent, launchd, uninstallAgent } from './launchAgent'
import { systemd } from './systemd'
import { openPage } from './openPage'
import { installDesktopApp, uninstallDesktopApp } from './desktopApp'
import { installSummary, uninstallSummary } from './agentSummary'
import { applySchedule, type ScheduleResult } from './schedule'
import { formatSchedule } from '../domain/schedule'

const repoDir = fileURLToPath(new URL('../..', import.meta.url))
const distDir = fileURLToPath(new URL('../../dist', import.meta.url))

const platform = currentPlatform()
const isMac = platform === 'mac'
const scheduler = isMac ? launchd : systemd

const jobDeps = (home: string, config: DailyConfig): DailyDeps => {
  const run = nodeRunner
  const gitBin = config.binaries.git
  const readToken = (): Promise<string> => (isMac ? readMondayToken(run) : readMondayTokenFile(home))
  return {
    home,
    projectsDir: claudeProjectsDir(),
    distDir,
    repoDir,
    now: () => new Date(),
    run,
    config,
    readSessionDays,
    resolveRepo: createRepoResolver(run, gitBin),
    commitsOn: (repo, branch, range) => commitsOn(run, gitBin, repo, branch, range),
    fetchPullRequests,
    fetchMonday: async () => fetchMondayItems({ token: await readToken(), boards: config.monday.boards }),
    fetchLinkedStories: async (ids) => fetchMondayItemsByIds({ token: await readToken(), boards: config.monday.boards, ids }),
    writeScript,
    readSlackRequests,
    crossRequests,
    publishToDrive,
    readDuetText,
    open: (url) => openPage(run, platform, url),
    log: (line) => console.log(line),
  }
}

const openedSuffix = (opened: string | null): string => (opened ? ` · abierto ${opened}` : '')

const runJob = async ({ day, noOpen, scheduled }: CliArgs): Promise<void> => {
  const home = dailyHome()
  const result = await withRunLock(home, async () => runDaily(jobDeps(home, await loadConfig(home)), { day, noOpen, scheduled }))
  const windows = result.windows.length > 0 ? ` · ventanas: ${result.windows.join(', ')}` : ''
  console.log(`[daily] listo: ${result.generated.join(', ')}${windows}${openedSuffix(result.opened)}`)
}

const runWeek = async ({ noOpen, scheduled }: CliArgs): Promise<void> => {
  if (skipsLateWeekClose({ now: () => new Date(), log: (line) => console.log(line) }, scheduled)) return
  const home = dailyHome()
  const result = await withRunLock(home, async () => runWeekClose(jobDeps(home, await loadConfig(home)), { noOpen, scheduled }))
  if (result.generated.length === 0) return
  console.log(`[daily] semana lista: ${result.generated.join(', ')}${openedSuffix(result.opened)}`)
}

const runDuetPublish = async ({ scheduled }: CliArgs): Promise<void> => {
  const home = dailyHome()
  const published = await runDuet(jobDeps(home, await loadConfig(home)), { scheduled })
  if (published) console.log(`[daily] duet: publiqué ${published}`)
}

const scheduleSummary = ({ schedule, changed, reloaded, siteUpdated }: ScheduleResult): string => {
  const agent = reloaded ? ' · agente reprogramado' : ' · el agente no está instalado: corré bun run install-agent'
  const site = siteUpdated ? ' · página actualizada' : ''
  return `[daily] horario: ${formatSchedule(schedule)}${changed ? `${agent}${site}` : ''}`
}

const main = async (): Promise<void> => {
  const args = parseCliArgs(process.argv.slice(2))
  if (args.command === 'install-agent') {
    const agents = await installAgent(nodeRunner, dailyHome(), repoDir, scheduler.agentsDir(), scheduler)
    const app = isMac ? await installDesktopApp(nodeRunner, dailyHome(), repoDir) : null
    console.log(installSummary(agents, app))
    return
  }
  if (args.command === 'schedule') {
    const home = dailyHome()
    const result = await withRunLock(home, async () =>
      applySchedule({ run: nodeRunner, home, repoDir, distDir, scheduler, now: () => new Date() }, args.scheduleArgs),
    )
    console.log(scheduleSummary(result))
    return
  }
  if (args.command === 'uninstall-agent') {
    const removed = await uninstallAgent(nodeRunner, scheduler.agentsDir(), scheduler)
    console.log(uninstallSummary(removed, isMac ? await uninstallDesktopApp() : null, isMac))
    return
  }
  if (args.command === 'semana') return runWeek(args)
  if (args.command === 'duet') return runDuetPublish(args)
  return runJob(args)
}

main().catch((error: unknown) => {
  console.error(`[daily] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
