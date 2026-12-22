import { BUILD_TIMEOUT_MS, DUET_PUBLISH_LEAD_MINUTES } from '../domain/thresholds'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { DailyBinaries, DailyConfig } from '../collectors/config'
import { configPath, loadConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'
import { agentRunTimes, type AgentRunTime } from '../domain/schedule'
import { weekCloseRunTime } from '../domain/weekClose'

export const AGENT_LABEL = 'com.sebastianopderbeck.daily'
export const WEEK_AGENT_LABEL = 'com.sebastianopderbeck.daily-semana'
export const DUET_AGENT_LABEL = 'com.sebastianopderbeck.daily-duet'

const BINARY_NAMES: (keyof DailyBinaries)[] = ['bun', 'gh', 'git', 'claude']
const LAUNCHCTL = '/bin/launchctl'

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const xmlString = (value: string): string => `<string>${escapeXml(value)}</string>`

export const defaultLaunchAgentsDir = (): string => join(homedir(), 'Library', 'LaunchAgents')

const plistPathIn = (agentsDir: string, label: string): string => join(agentsDir, `${label}.plist`)

export interface AgentParams {
  bunPath: string
  repoDir: string
  logPath: string
  pathEnv: string
  home: string
  label: string
  jobArgs: string[]
  runTimes: AgentRunTime[]
}

export interface AgentScheduler {
  shell: [string, ...string[]]
  agentsDir: () => string
  pathIn: (agentsDir: string, label: string) => string
  load: (run: Runner, agentsDir: string, params: AgentParams) => Promise<void>
  unload: (run: Runner, agentsDir: string, label: string) => Promise<void>
}

interface AgentPaths {
  home: string
  repoDir: string
  agentsDir?: string
  scheduler?: AgentScheduler
}

export const buildPlist = ({ bunPath, repoDir, logPath, pathEnv, home, label, jobArgs, runTimes }: AgentParams): string => {
  const intervals = runTimes
    .map(
      ({ weekday, hour, minute }) => `    <dict>
      <key>Weekday</key>
      <integer>${weekday}</integer>
      <key>Hour</key>
      <integer>${hour}</integer>
      <key>Minute</key>
      <integer>${minute}</integer>
    </dict>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${xmlString(label)}
  <key>ProgramArguments</key>
  <array>
    ${xmlString(bunPath)}
    <string>run</string>
    ${xmlString(join(repoDir, 'src', 'job', 'cli.ts'))}
    ${jobArgs.map(xmlString).join('\n    ')}
  </array>
  <key>WorkingDirectory</key>
  ${xmlString(repoDir)}
  <key>StartCalendarInterval</key>
  <array>
${intervals}
  </array>
  <key>StandardOutPath</key>
  ${xmlString(logPath)}
  <key>StandardErrorPath</key>
  ${xmlString(logPath)}
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    ${xmlString(pathEnv)}
    <key>HOME</key>
    ${xmlString(home)}
  </dict>
</dict>
</plist>
`
}

const resolveBinary = async (run: Runner, [shell, ...shellArgs]: AgentScheduler['shell'], name: string): Promise<string> => {
  const result = await run(shell, [...shellArgs, `command -v ${name}`])
  const path = result.stdout.trim().split('\n').at(-1) ?? ''
  if (result.code !== 0 || !path.startsWith('/')) throw new Error(`No encontré "${name}" en el PATH de ${basename(shell)}`)
  return path
}

const guiDomain = (): string => `gui/${process.getuid?.() ?? 501}`

const pathEnvOf = (binaries: DailyBinaries): string => [...new Set([...BINARY_NAMES.map((name) => dirname(binaries[name])), '/usr/bin', '/bin'])].join(':')

export const buildPage = async (run: Runner, bunBin: string, repoDir: string): Promise<void> => {
  const build = await run(bunBin, ['run', 'build'], { cwd: repoDir, timeoutMs: BUILD_TIMEOUT_MS })
  if (build.code !== 0) throw new Error(`Falló "bun run build": ${build.stderr.trim()}`)
}

const bootout = (run: Runner, label: string) => run(LAUNCHCTL, ['bootout', `${guiDomain()}/${label}`])

export const launchd: AgentScheduler = {
  shell: ['/bin/zsh', '-lc'],
  agentsDir: defaultLaunchAgentsDir,
  pathIn: plistPathIn,
  load: async (run, agentsDir, params) => {
    const { label } = params
    const plistPath = plistPathIn(agentsDir, label)
    await mkdir(agentsDir, { recursive: true })
    await writeFile(plistPath, buildPlist(params))
    await bootout(run, label)
    const bootstrap = await run(LAUNCHCTL, ['bootstrap', guiDomain(), plistPath])
    if (bootstrap.code !== 0) throw new Error(`Falló launchctl bootstrap de ${label}: ${bootstrap.stderr.trim()}`)
  },
  unload: async (run, agentsDir, label) => {
    await bootout(run, label)
    await rm(plistPathIn(agentsDir, label), { force: true })
  },
}

export interface InstalledAgents {
  plistPath: string
  weekPlistPath: string | null
  duetPlistPath: string | null
}

export interface RemovedAgents {
  weekAgent: boolean
  duetAgent: boolean
}

interface AgentSpec {
  label: string
  jobArgs: string[]
  runTimes: AgentRunTime[]
}

const writeAndLoadOne = async (
  run: Runner,
  { binaries }: Pick<DailyConfig, 'binaries'>,
  { label, jobArgs, runTimes }: AgentSpec,
  { home, repoDir, scheduler = launchd, agentsDir = scheduler.agentsDir() }: AgentPaths,
): Promise<string> => {
  const logPath = join(home, 'logs', 'daily.log')
  await mkdir(dirname(logPath), { recursive: true })
  await scheduler.load(run, agentsDir, { bunPath: binaries.bun, repoDir, logPath, pathEnv: pathEnvOf(binaries), home: homedir(), label, jobArgs, runTimes })
  return scheduler.pathIn(agentsDir, label)
}

type AgentsConfig = Pick<DailyConfig, 'binaries' | 'schedule' | 'weekClose' | 'duet'>

const isInstalled = async (scheduler: AgentScheduler, agentsDir: string, label: string): Promise<boolean> =>
  (await stat(scheduler.pathIn(agentsDir, label)).catch(() => null)) !== null

const duetRunTimes = ({ schedule, weekClose }: Pick<DailyConfig, 'schedule' | 'weekClose'>): AgentRunTime[] => [
  ...agentRunTimes(schedule, DUET_PUBLISH_LEAD_MINUTES),
  ...(weekClose ? [weekCloseRunTime(weekClose, DUET_PUBLISH_LEAD_MINUTES)] : []),
]

const writeAndLoadDuetAgent = async (run: Runner, { duet, ...config }: AgentsConfig, paths: AgentPaths): Promise<string | null> => {
  if (duet) return writeAndLoadOne(run, config, { label: DUET_AGENT_LABEL, jobArgs: ['duet', '--scheduled'], runTimes: duetRunTimes(config) }, paths)
  const { scheduler = launchd, agentsDir = scheduler.agentsDir() } = paths
  if (await isInstalled(scheduler, agentsDir, DUET_AGENT_LABEL)) await scheduler.unload(run, agentsDir, DUET_AGENT_LABEL)
  return null
}

const writeAndLoadAgent = async (run: Runner, config: AgentsConfig, paths: AgentPaths): Promise<InstalledAgents> => {
  const { binaries, schedule, weekClose } = config
  const plistPath = await writeAndLoadOne(run, { binaries }, { label: AGENT_LABEL, jobArgs: ['--scheduled'], runTimes: agentRunTimes(schedule) }, paths)
  if (weekClose) {
    const weekPlistPath = await writeAndLoadOne(
      run,
      { binaries },
      { label: WEEK_AGENT_LABEL, jobArgs: ['semana', '--scheduled'], runTimes: [weekCloseRunTime(weekClose)] },
      paths,
    )
    return { plistPath, weekPlistPath, duetPlistPath: await writeAndLoadDuetAgent(run, config, paths) }
  }
  const { scheduler = launchd, agentsDir = scheduler.agentsDir() } = paths
  await scheduler.unload(run, agentsDir, WEEK_AGENT_LABEL)
  return { plistPath, weekPlistPath: null, duetPlistPath: await writeAndLoadDuetAgent(run, config, paths) }
}

export const installAgent = async (
  run: Runner,
  home: string,
  repoDir: string,
  agentsDir?: string,
  scheduler: AgentScheduler = launchd,
): Promise<InstalledAgents> => {
  const { schedule, weekClose, duet } = await loadConfig(home)
  const resolved = await Promise.all(BINARY_NAMES.map(async (name) => [name, await resolveBinary(run, scheduler.shell, name)] as const))
  const binaries = Object.fromEntries(resolved) as Record<keyof DailyBinaries, string>
  const raw = JSON.parse(await readFile(configPath(home), 'utf8')) as Record<string, unknown>
  await writeFile(configPath(home), `${JSON.stringify({ ...raw, binaries }, null, 2)}\n`)
  await buildPage(run, binaries.bun, repoDir)
  return writeAndLoadAgent(run, { binaries, schedule, weekClose, duet }, { home, repoDir, agentsDir, scheduler })
}

export const reloadAgent = async (run: Runner, config: DailyConfig, paths: AgentPaths): Promise<boolean> => {
  const { scheduler = launchd, agentsDir = scheduler.agentsDir() } = paths
  if (!(await isInstalled(scheduler, agentsDir, AGENT_LABEL))) return false
  await writeAndLoadAgent(run, config, paths)
  return true
}

export const uninstallAgent = async (run: Runner, agentsDir?: string, scheduler: AgentScheduler = launchd): Promise<RemovedAgents> => {
  const dir = agentsDir ?? scheduler.agentsDir()
  const [weekAgent, duetAgent] = await Promise.all([isInstalled(scheduler, dir, WEEK_AGENT_LABEL), isInstalled(scheduler, dir, DUET_AGENT_LABEL)])
  const labels = [AGENT_LABEL, WEEK_AGENT_LABEL, ...(duetAgent ? [DUET_AGENT_LABEL] : [])]
  await Promise.all(labels.map((label) => scheduler.unload(run, dir, label)))
  return { weekAgent, duetAgent }
}
