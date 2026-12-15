import { BUILD_TIMEOUT_MS } from '../domain/thresholds'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { DailyBinaries, DailyConfig } from '../collectors/config'
import { configPath, loadConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'
import { agentRunTimes, type AgentRunTime } from '../domain/schedule'
import { weekCloseRunTime } from '../domain/weekClose'

export const AGENT_LABEL = 'com.sebastianopderbeck.daily'
export const WEEK_AGENT_LABEL = 'com.sebastianopderbeck.daily-semana'

const BINARY_NAMES: (keyof DailyBinaries)[] = ['bun', 'gh', 'git', 'claude']
const LAUNCHCTL = '/bin/launchctl'

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const xmlString = (value: string): string => `<string>${escapeXml(value)}</string>`

export const defaultLaunchAgentsDir = (): string => join(homedir(), 'Library', 'LaunchAgents')

const plistPathIn = (agentsDir: string, label: string): string => join(agentsDir, `${label}.plist`)

interface PlistParams {
  bunPath: string
  repoDir: string
  logPath: string
  pathEnv: string
  home: string
  label: string
  jobArgs: string[]
  runTimes: AgentRunTime[]
}

interface AgentPaths {
  home: string
  repoDir: string
  agentsDir?: string
}

export const buildPlist = ({ bunPath, repoDir, logPath, pathEnv, home, label, jobArgs, runTimes }: PlistParams): string => {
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

const resolveBinary = async (run: Runner, name: string): Promise<string> => {
  const result = await run('/bin/zsh', ['-lc', `command -v ${name}`])
  const path = result.stdout.trim().split('\n').at(-1) ?? ''
  if (result.code !== 0 || !path.startsWith('/')) throw new Error(`No encontré "${name}" en el PATH de zsh`)
  return path
}

const guiDomain = (): string => `gui/${process.getuid?.() ?? 501}`

const pathEnvOf = (binaries: DailyBinaries): string => [...new Set([...BINARY_NAMES.map((name) => dirname(binaries[name])), '/usr/bin', '/bin'])].join(':')

export const buildPage = async (run: Runner, bunBin: string, repoDir: string): Promise<void> => {
  const build = await run(bunBin, ['run', 'build'], { cwd: repoDir, timeoutMs: BUILD_TIMEOUT_MS })
  if (build.code !== 0) throw new Error(`Falló "bun run build": ${build.stderr.trim()}`)
}

const bootout = (run: Runner, label: string) => run(LAUNCHCTL, ['bootout', `${guiDomain()}/${label}`])

export interface InstalledAgents {
  plistPath: string
  weekPlistPath: string | null
}

export interface RemovedAgents {
  weekAgent: boolean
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
  { home, repoDir, agentsDir = defaultLaunchAgentsDir() }: AgentPaths,
): Promise<string> => {
  const logPath = join(home, 'logs', 'daily.log')
  await mkdir(dirname(logPath), { recursive: true })
  const plistPath = plistPathIn(agentsDir, label)
  await mkdir(agentsDir, { recursive: true })
  await writeFile(plistPath, buildPlist({ bunPath: binaries.bun, repoDir, logPath, pathEnv: pathEnvOf(binaries), home: homedir(), label, jobArgs, runTimes }))
  await bootout(run, label)
  const bootstrap = await run(LAUNCHCTL, ['bootstrap', guiDomain(), plistPath])
  if (bootstrap.code !== 0) throw new Error(`Falló launchctl bootstrap de ${label}: ${bootstrap.stderr.trim()}`)
  return plistPath
}

const writeAndLoadAgent = async (
  run: Runner,
  { binaries, schedule, weekClose }: Pick<DailyConfig, 'binaries' | 'schedule' | 'weekClose'>,
  paths: AgentPaths,
): Promise<InstalledAgents> => {
  const plistPath = await writeAndLoadOne(run, { binaries }, { label: AGENT_LABEL, jobArgs: ['--scheduled'], runTimes: agentRunTimes(schedule) }, paths)
  if (weekClose) {
    const weekPlistPath = await writeAndLoadOne(
      run,
      { binaries },
      { label: WEEK_AGENT_LABEL, jobArgs: ['semana', '--scheduled'], runTimes: [weekCloseRunTime(weekClose)] },
      paths,
    )
    return { plistPath, weekPlistPath }
  }
  await bootout(run, WEEK_AGENT_LABEL)
  await rm(plistPathIn(paths.agentsDir ?? defaultLaunchAgentsDir(), WEEK_AGENT_LABEL), { force: true })
  return { plistPath, weekPlistPath: null }
}

export const installAgent = async (run: Runner, home: string, repoDir: string, agentsDir: string = defaultLaunchAgentsDir()): Promise<InstalledAgents> => {
  const { schedule, weekClose } = await loadConfig(home)
  const resolved = await Promise.all(BINARY_NAMES.map(async (name) => [name, await resolveBinary(run, name)] as const))
  const binaries = Object.fromEntries(resolved) as Record<keyof DailyBinaries, string>
  const raw = JSON.parse(await readFile(configPath(home), 'utf8')) as Record<string, unknown>
  await writeFile(configPath(home), `${JSON.stringify({ ...raw, binaries }, null, 2)}\n`)
  await buildPage(run, binaries.bun, repoDir)
  return writeAndLoadAgent(run, { binaries, schedule, weekClose }, { home, repoDir, agentsDir })
}

export const reloadAgent = async (run: Runner, config: DailyConfig, { home, repoDir, agentsDir = defaultLaunchAgentsDir() }: AgentPaths): Promise<boolean> => {
  const installed = await stat(plistPathIn(agentsDir, AGENT_LABEL)).catch(() => null)
  if (!installed) return false
  await writeAndLoadAgent(run, config, { home, repoDir, agentsDir })
  return true
}

export const uninstallAgent = async (run: Runner, agentsDir: string = defaultLaunchAgentsDir()): Promise<RemovedAgents> => {
  const weekAgent = (await stat(plistPathIn(agentsDir, WEEK_AGENT_LABEL)).catch(() => null)) !== null
  await Promise.all(
    [AGENT_LABEL, WEEK_AGENT_LABEL].map(async (label) => {
      await bootout(run, label)
      await rm(plistPathIn(agentsDir, label), { force: true })
    }),
  )
  return { weekAgent }
}
