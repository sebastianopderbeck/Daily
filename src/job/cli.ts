import { fileURLToPath } from 'node:url'
import { loadConfig } from '../collectors/config'
import { claudeProjectsDir, dailyHome } from '../collectors/paths'
import { nodeRunner } from '../collectors/run'
import { readSessionDays } from '../collectors/sessions'
import { commitsOn, createRepoResolver } from '../collectors/git'
import { fetchPullRequests } from '../collectors/github'
import { fetchMondayItems, fetchMondayItemsByIds, readMondayToken } from '../collectors/monday'
import { writeScript } from '../collectors/claudeScript'
import { parseCliArgs, type CliArgs } from './args'
import { runDaily } from './runDaily'
import { installAgent, uninstallAgent } from './launchAgent'
import { installDesktopApp, uninstallDesktopApp, type DesktopApp, type DesktopAppFailure } from './desktopApp'
import { applySchedule, type ScheduleResult } from './schedule'
import { formatSchedule } from '../domain/schedule'

const repoDir = fileURLToPath(new URL('../..', import.meta.url))
const distDir = fileURLToPath(new URL('../../dist', import.meta.url))

const runJob = async ({ day, noOpen, scheduled }: CliArgs): Promise<void> => {
  const home = dailyHome()
  const config = await loadConfig(home)
  const run = nodeRunner
  const gitBin = config.binaries.git
  const result = await runDaily(
    {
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
      fetchMonday: async () => fetchMondayItems({ token: await readMondayToken(run), boards: config.monday.boards }),
      fetchLinkedStories: async (ids) => fetchMondayItemsByIds({ token: await readMondayToken(run), boards: config.monday.boards, ids }),
      writeScript,
      open: async (url) => {
        await run('/usr/bin/open', [url])
      },
      log: (line) => console.log(line),
    },
    { day, noOpen, scheduled },
  )
  const windows = result.windows.length > 0 ? ` · ventanas: ${result.windows.join(', ')}` : ''
  console.log(`[daily] listo: ${result.generated.join(', ')}${windows}${result.opened ? ` · abierto ${result.opened}` : ''}`)
}

const scheduleSummary = ({ schedule, changed, reloaded, siteUpdated }: ScheduleResult): string => {
  const agent = reloaded ? ' · agente reprogramado' : ' · el agente no está instalado: corré bun run install-agent'
  const site = siteUpdated ? ' · página actualizada' : ''
  return `[daily] horario: ${formatSchedule(schedule)}${changed ? `${agent}${site}` : ''}`
}

const appSummary = (app: DesktopApp | DesktopAppFailure): string => {
  if ('error' in app) return `no pude crear ${app.appPath}: ${app.error}`
  return `app en ${app.appPath}${app.hasIcon ? '' : ' (sin ícono: no pude generarlo)'}`
}

const installSummary = (plistPath: string, app: DesktopApp | DesktopAppFailure): string => `[daily] agente instalado en ${plistPath} · ${appSummary(app)}`

const uninstallSummary = (failure: DesktopAppFailure | null): string =>
  failure ? `[daily] agente desinstalado · no pude borrar ${failure.appPath}: ${failure.error}` : '[daily] agente y app desinstalados'

const main = async (): Promise<void> => {
  const args = parseCliArgs(process.argv.slice(2))
  if (args.command === 'install-agent') {
    const plistPath = await installAgent(nodeRunner, dailyHome(), repoDir)
    const app = await installDesktopApp(nodeRunner, dailyHome(), repoDir)
    console.log(installSummary(plistPath, app))
    return
  }
  if (args.command === 'schedule') {
    const result = await applySchedule({ run: nodeRunner, home: dailyHome(), repoDir, distDir, now: () => new Date() }, args.scheduleArgs)
    console.log(scheduleSummary(result))
    return
  }
  if (args.command === 'uninstall-agent') {
    await uninstallAgent(nodeRunner)
    console.log(uninstallSummary(await uninstallDesktopApp()))
    return
  }
  return runJob(args)
}

main().catch((error: unknown) => {
  console.error(`[daily] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
