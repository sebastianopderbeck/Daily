import { fileURLToPath } from 'node:url'
import { loadConfig } from '../collectors/config'
import { claudeProjectsDir, dailyHome } from '../collectors/paths'
import { nodeRunner } from '../collectors/run'
import { readSessionDays } from '../collectors/sessions'
import { commitsOn, createRepoResolver } from '../collectors/git'
import { fetchPullRequests } from '../collectors/github'
import { fetchMondayItems, readMondayToken } from '../collectors/monday'
import { writeScript } from '../collectors/claudeScript'
import { parseCliArgs, type CliArgs } from './args'
import { runDaily } from './runDaily'
import { installAgent, uninstallAgent } from './launchAgent'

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

const main = async (): Promise<void> => {
  const args = parseCliArgs(process.argv.slice(2))
  if (args.command === 'install-agent') {
    console.log(`[daily] agente instalado en ${await installAgent(nodeRunner, dailyHome(), repoDir)}`)
    return
  }
  if (args.command === 'uninstall-agent') {
    await uninstallAgent(nodeRunner)
    console.log('[daily] agente desinstalado')
    return
  }
  return runJob(args)
}

main().catch((error: unknown) => {
  console.error(`[daily] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
