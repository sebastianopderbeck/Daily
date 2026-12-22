import { BUILD_TIMEOUT_MS } from '../domain/thresholds'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RunOptions, Runner } from '../collectors/run'
import type { DailyConfig } from '../collectors/config'
import { DEFAULT_SCHEDULE, agentRunTimes } from '../domain/schedule'
import { weekCloseRunTime } from '../domain/weekClose'
import { AGENT_LABEL, DUET_AGENT_LABEL, WEEK_AGENT_LABEL, buildPlist, installAgent, reloadAgent, uninstallAgent } from './launchAgent'

const params = {
  bunPath: '/opt/bin/bun',
  repoDir: '/w/Daily',
  logPath: '/u/.daily/logs/daily.log',
  pathEnv: '/opt/bin:/usr/bin:/bin',
  home: '/u',
  label: AGENT_LABEL,
  jobArgs: ['--scheduled'],
  runTimes: agentRunTimes(DEFAULT_SCHEDULE),
}

const weekParams = { ...params, label: WEEK_AGENT_LABEL, jobArgs: ['semana', '--scheduled'], runTimes: [weekCloseRunTime('18:00')] }

const ninethirty = { ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }

const recordingRunner = (): Runner & { calls: { cmd: string; args: string[]; opts?: RunOptions }[] } => {
  const calls: { cmd: string; args: string[]; opts?: RunOptions }[] = []
  const run = async (cmd: string, args: string[], opts?: RunOptions) => {
    calls.push({ cmd, args, opts })
    const binary = /command -v (\w+)/.exec(args.join(' '))?.[1]
    return { code: 0, stdout: binary ? `/opt/${binary}/bin/${binary}\n` : '', stderr: '' }
  }
  return Object.assign(run, { calls })
}

describe('buildPlist', () => {
  const plist = buildPlist(params)

  it('names the agent and runs the job with bun', () => {
    expect(plist).toContain(`<string>${AGENT_LABEL}</string>`)
    expect(plist).toContain('<string>/opt/bin/bun</string>')
    expect(plist).toContain('<string>/w/Daily/src/job/cli.ts</string>')
  })

  it('runs every weekday at 10:55', () => {
    expect(plist.match(/<key>Weekday<\/key>/g)).toHaveLength(5)
    expect([1, 2, 3, 4, 5].every((weekday) => plist.includes(`<key>Weekday</key>\n      <integer>${weekday}</integer>`))).toBe(true)
    expect(plist).toContain('<integer>10</integer>')
    expect(plist).toContain('<integer>55</integer>')
  })

  it('follows the schedule', () => {
    const custom = buildPlist({ ...params, runTimes: agentRunTimes(ninethirty) })
    expect(custom.match(/<key>Weekday<\/key>/g)).toHaveLength(4)
    expect(custom).toContain(
      '<key>Weekday</key>\n      <integer>1</integer>\n      <key>Hour</key>\n      <integer>9</integer>\n      <key>Minute</key>\n      <integer>25</integer>',
    )
    expect(custom).not.toContain('<key>Weekday</key>\n      <integer>5</integer>')
  })

  it('marks the run as scheduled', () => {
    expect(plist).toContain('<string>/w/Daily/src/job/cli.ts</string>\n    <string>--scheduled</string>')
  })

  it('logs to the daily log', () => {
    expect(plist.match(/<string>\/u\/\.daily\/logs\/daily\.log<\/string>/g)).toHaveLength(2)
  })

  it('builds the Friday agent with its own label, arguments and time', () => {
    const week = buildPlist(weekParams)
    expect(week).toContain(`<string>${WEEK_AGENT_LABEL}</string>`)
    expect(week).toContain('<string>/w/Daily/src/job/cli.ts</string>\n    <string>semana</string>\n    <string>--scheduled</string>')
    expect(week).toContain(
      '<key>Weekday</key>\n      <integer>5</integer>\n      <key>Hour</key>\n      <integer>18</integer>\n      <key>Minute</key>\n      <integer>0</integer>',
    )
    expect(week.match(/<key>Weekday<\/key>/g)).toHaveLength(1)
    expect(week.match(/<string>\/u\/\.daily\/logs\/daily\.log<\/string>/g)).toHaveLength(2)
  })

  it('escapes paths for XML', () => {
    expect(buildPlist({ ...params, repoDir: '/w/A&B' })).toContain('/w/A&amp;B')
  })
})

const configWith = (schedule: DailyConfig['schedule'], weekClose: DailyConfig['weekClose'] = '18:00'): DailyConfig => ({
  workOwners: ['Acme'],
  workLabel: 'Acme',
  monday: { boards: [], inProgressLabel: 'En Desarrollo' },
  binaries: { bun: '/opt/bun/bin/bun', gh: '/opt/gh/bin/gh', git: '/opt/git/bin/git', claude: '/opt/claude/bin/claude' },
  schedule,
  weekClose,
  slack: null,
  duet: null,
})

describe('installAgent', () => {
  const setup = () => {
    const home = mkdtempSync(join(tmpdir(), 'daily-agent-home-'))
    const agentsDir = mkdtempSync(join(tmpdir(), 'daily-agents-'))
    writeFileSync(
      join(home, 'config.json'),
      JSON.stringify({ workOwners: ['Acme'], workLabel: 'Acme', monday: { boards: [], inProgressLabel: 'En Desarrollo' } }),
    )
    return { home, agentsDir, run: recordingRunner() }
  }

  it('stores the absolute binaries, builds the page, writes the plist and loads it', async () => {
    const { home, agentsDir, run } = setup()
    const { plistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    const config = JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as { binaries: Record<string, string> }
    expect(config.binaries).toEqual({ bun: '/opt/bun/bin/bun', gh: '/opt/gh/bin/gh', git: '/opt/git/bin/git', claude: '/opt/claude/bin/claude' })
    expect(run.calls.find((call) => call.args.join(' ') === 'run build')?.opts).toEqual({ cwd: '/w/Daily', timeoutMs: BUILD_TIMEOUT_MS })
    expect(existsSync(plistPath)).toBe(true)
    expect(readFileSync(plistPath, 'utf8')).toContain('/opt/bun/bin:/opt/gh/bin:/opt/git/bin:/opt/claude/bin:/usr/bin:/bin')
    const launchctl = run.calls.filter((call) => call.cmd === '/bin/launchctl').map((call) => call.args[0])
    expect(launchctl).toEqual(['bootout', 'bootstrap', 'bootout', 'bootstrap'])
  })

  it('writes and loads both plists', async () => {
    const { home, agentsDir, run } = setup()
    const { weekPlistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    const weekPlist = join(agentsDir, `${WEEK_AGENT_LABEL}.plist`)
    expect(weekPlistPath).toBe(weekPlist)
    expect(readFileSync(weekPlist, 'utf8')).toContain('<string>semana</string>')
    const launchctl = run.calls.filter((call) => call.cmd === '/bin/launchctl')
    expect(launchctl.filter((call) => call.args[0] === 'bootstrap').map((call) => call.args[2])).toEqual([join(agentsDir, `${AGENT_LABEL}.plist`), weekPlist])
  })

  it('reports no Friday plist when weekClose is null', async () => {
    const { home, agentsDir, run } = setup()
    const raw = JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as Record<string, unknown>
    writeFileSync(join(home, 'config.json'), JSON.stringify({ ...raw, weekClose: null }))
    const { plistPath, weekPlistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    expect(plistPath).toBe(join(agentsDir, `${AGENT_LABEL}.plist`))
    expect(weekPlistPath).toBeNull()
    expect(existsSync(join(agentsDir, `${WEEK_AGENT_LABEL}.plist`))).toBe(false)
  })

  it('reloadAgent leaves no Friday plist when weekClose is null', async () => {
    const { home, agentsDir, run } = setup()
    await installAgent(run, home, '/w/Daily', agentsDir)
    const reloadRun = recordingRunner()
    await reloadAgent(reloadRun, configWith(DEFAULT_SCHEDULE, null), { home, repoDir: '/w/Daily', agentsDir })
    expect(existsSync(join(agentsDir, `${WEEK_AGENT_LABEL}.plist`))).toBe(false)
    expect(existsSync(join(agentsDir, `${AGENT_LABEL}.plist`))).toBe(true)
    const launchctl = reloadRun.calls.filter((call) => call.cmd === '/bin/launchctl')
    expect(launchctl.some((call) => call.args[0] === 'bootout' && call.args[1]?.endsWith(`/${WEEK_AGENT_LABEL}`))).toBe(true)
    expect(launchctl.filter((call) => call.args[0] === 'bootstrap')).toHaveLength(1)
  })

  it('does not throw when the Friday bootout fails', async () => {
    const { home, agentsDir } = setup()
    const failingBootout: Runner = async (_cmd, args) => ({ code: args[0] === 'bootout' ? 3 : 0, stdout: '', stderr: '' })
    await installAgent(recordingRunner(), home, '/w/Daily', agentsDir)
    await expect(reloadAgent(failingBootout, configWith(DEFAULT_SCHEDULE, null), { home, repoDir: '/w/Daily', agentsDir })).resolves.toBe(true)
  })

  it('names the Friday agent when only its bootstrap fails', async () => {
    const { home, agentsDir } = setup()
    const failingWeek: Runner = async (_cmd, args) => ({
      code: args[0] === 'bootstrap' && args[2]?.includes(WEEK_AGENT_LABEL) ? 5 : 0,
      stdout: /command -v (\w+)/.exec(args.join(' '))?.[1] ? '/opt/x/bin/x\n' : '',
      stderr: 'boom',
    })
    await expect(installAgent(failingWeek, home, '/w/Daily', agentsDir)).rejects.toThrow(`Falló launchctl bootstrap de ${WEEK_AGENT_LABEL}: boom`)
  })

  it('installs, reloads without and removes the Duet agent', async () => {
    const { home, agentsDir, run } = setup()
    const raw = JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as Record<string, unknown>
    writeFileSync(join(home, 'config.json'), JSON.stringify({ ...raw, duet: { folderId: 'carpeta' } }))
    const { duetPlistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    const duetPlist = join(agentsDir, `${DUET_AGENT_LABEL}.plist`)
    expect(duetPlistPath).toBe(duetPlist)
    const plist = readFileSync(duetPlist, 'utf8')
    expect(plist).toContain('<string>duet</string>\n    <string>--scheduled</string>')
    expect(plist.match(/<key>Weekday<\/key>/g)).toHaveLength(6)
    expect(await uninstallAgent(run, agentsDir)).toEqual({ weekAgent: true, duetAgent: true })
    expect(existsSync(duetPlist)).toBe(false)

    await installAgent(run, home, '/w/Daily', agentsDir)
    await reloadAgent(run, configWith(DEFAULT_SCHEDULE), { home, repoDir: '/w/Daily', agentsDir })
    expect(existsSync(duetPlist)).toBe(false)
  })

  it('installs the agent with the schedule of the config', async () => {
    const { home, agentsDir, run } = setup()
    const raw = JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as Record<string, unknown>
    writeFileSync(join(home, 'config.json'), JSON.stringify({ ...raw, schedule: ninethirty }))
    const { plistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    expect(readFileSync(plistPath, 'utf8').match(/<key>Weekday<\/key>/g)).toHaveLength(4)
  })

  it('reloadAgent does nothing when the agent is not installed', async () => {
    const { home, agentsDir, run } = setup()
    expect(await reloadAgent(run, configWith(DEFAULT_SCHEDULE), { home, repoDir: '/w/Daily', agentsDir })).toBe(false)
    expect(run.calls).toEqual([])
  })

  it('reloadAgent rewrites and reloads an installed agent without building', async () => {
    const { home, agentsDir, run } = setup()
    const { plistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    const reloadRun = recordingRunner()
    expect(await reloadAgent(reloadRun, configWith(ninethirty), { home, repoDir: '/w/Daily', agentsDir })).toBe(true)
    expect(readFileSync(plistPath, 'utf8')).toContain('<integer>25</integer>')
    expect(readFileSync(plistPath, 'utf8')).toContain('<string>/opt/bun/bin/bun</string>')
    expect(reloadRun.calls.map((call) => call.args[0])).toEqual(['bootout', 'bootstrap', 'bootout', 'bootstrap'])
  })

  it('removes the agent', async () => {
    const { home, agentsDir, run } = setup()
    const { plistPath } = await installAgent(run, home, '/w/Daily', agentsDir)
    expect(await uninstallAgent(run, agentsDir)).toEqual({ weekAgent: true, duetAgent: false })
    expect(existsSync(plistPath)).toBe(false)
    expect(existsSync(join(agentsDir, `${WEEK_AGENT_LABEL}.plist`))).toBe(false)
    const bootouts = run.calls.filter((call) => call.args[0] === 'bootout').map((call) => call.args[1])
    expect(bootouts.filter((target) => target?.endsWith(`/${WEEK_AGENT_LABEL}`))).toHaveLength(2)
  })

  it('reports no Friday agent removed when there was none', async () => {
    const { agentsDir, run } = setup()
    expect(await uninstallAgent(run, agentsDir)).toEqual({ weekAgent: false, duetAgent: false })
  })
})
