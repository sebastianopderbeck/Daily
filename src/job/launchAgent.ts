import { BUILD_TIMEOUT_MS } from '../domain/thresholds'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { DailyBinaries } from '../collectors/config'
import { configPath, loadConfig } from '../collectors/config'
import type { Runner } from '../collectors/run'

export const AGENT_LABEL = 'com.sebastianopderbeck.daily'

const RUN_HOUR = 10
const RUN_MINUTE = 55
const WEEKDAYS = [1, 2, 3, 4, 5]
const BINARY_NAMES: (keyof DailyBinaries)[] = ['bun', 'gh', 'git', 'claude']
const LAUNCHCTL = '/bin/launchctl'

const escapeXml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const xmlString = (value: string): string => `<string>${escapeXml(value)}</string>`

export const defaultLaunchAgentsDir = (): string => join(homedir(), 'Library', 'LaunchAgents')

const plistPathIn = (agentsDir: string): string => join(agentsDir, `${AGENT_LABEL}.plist`)

export const buildPlist = ({
  bunPath,
  repoDir,
  logPath,
  pathEnv,
  home,
}: {
  bunPath: string
  repoDir: string
  logPath: string
  pathEnv: string
  home: string
}): string => {
  const intervals = WEEKDAYS.map(
    (weekday) => `    <dict>
      <key>Weekday</key>
      <integer>${weekday}</integer>
      <key>Hour</key>
      <integer>${RUN_HOUR}</integer>
      <key>Minute</key>
      <integer>${RUN_MINUTE}</integer>
    </dict>`,
  ).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  ${xmlString(AGENT_LABEL)}
  <key>ProgramArguments</key>
  <array>
    ${xmlString(bunPath)}
    <string>run</string>
    ${xmlString(join(repoDir, 'src', 'job', 'cli.ts'))}
    <string>--scheduled</string>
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

export const installAgent = async (run: Runner, home: string, repoDir: string, agentsDir: string = defaultLaunchAgentsDir()): Promise<string> => {
  await loadConfig(home)
  const resolved = await Promise.all(BINARY_NAMES.map(async (name) => [name, await resolveBinary(run, name)] as const))
  const binaries = Object.fromEntries(resolved) as Record<keyof DailyBinaries, string>
  const raw = JSON.parse(await readFile(configPath(home), 'utf8')) as Record<string, unknown>
  await writeFile(configPath(home), `${JSON.stringify({ ...raw, binaries }, null, 2)}\n`)

  const build = await run(binaries.bun, ['run', 'build'], { cwd: repoDir, timeoutMs: BUILD_TIMEOUT_MS })
  if (build.code !== 0) throw new Error(`Falló "bun run build": ${build.stderr.trim()}`)

  const logPath = join(home, 'logs', 'daily.log')
  await mkdir(dirname(logPath), { recursive: true })
  const pathEnv = [...new Set([...BINARY_NAMES.map((name) => dirname(binaries[name])), '/usr/bin', '/bin'])].join(':')
  const plistPath = plistPathIn(agentsDir)
  await mkdir(agentsDir, { recursive: true })
  await writeFile(plistPath, buildPlist({ bunPath: binaries.bun, repoDir, logPath, pathEnv, home: homedir() }))

  await run(LAUNCHCTL, ['bootout', `${guiDomain()}/${AGENT_LABEL}`])
  const bootstrap = await run(LAUNCHCTL, ['bootstrap', guiDomain(), plistPath])
  if (bootstrap.code !== 0) throw new Error(`Falló launchctl bootstrap: ${bootstrap.stderr.trim()}`)
  return plistPath
}

export const uninstallAgent = async (run: Runner, agentsDir: string = defaultLaunchAgentsDir()): Promise<void> => {
  await run(LAUNCHCTL, ['bootout', `${guiDomain()}/${AGENT_LABEL}`])
  await rm(plistPathIn(agentsDir), { force: true })
}
