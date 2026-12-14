import { BUILD_TIMEOUT_MS } from '../domain/thresholds'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RunOptions, Runner } from '../collectors/run'
import { AGENT_LABEL, buildPlist, installAgent, uninstallAgent } from './launchAgent'

const params = { bunPath: '/opt/bin/bun', repoDir: '/w/Daily', logPath: '/u/.daily/logs/daily.log', pathEnv: '/opt/bin:/usr/bin:/bin', home: '/u' }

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

  it('marks the run as scheduled', () => {
    expect(plist).toContain('<string>/w/Daily/src/job/cli.ts</string>\n    <string>--scheduled</string>')
  })

  it('logs to the daily log', () => {
    expect(plist.match(/<string>\/u\/\.daily\/logs\/daily\.log<\/string>/g)).toHaveLength(2)
  })

  it('escapes paths for XML', () => {
    expect(buildPlist({ ...params, repoDir: '/w/A&B' })).toContain('/w/A&amp;B')
  })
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
    const plistPath = await installAgent(run, home, '/w/Daily', agentsDir)
    const config = JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as { binaries: Record<string, string> }
    expect(config.binaries).toEqual({ bun: '/opt/bun/bin/bun', gh: '/opt/gh/bin/gh', git: '/opt/git/bin/git', claude: '/opt/claude/bin/claude' })
    expect(run.calls.find((call) => call.args.join(' ') === 'run build')?.opts).toEqual({ cwd: '/w/Daily', timeoutMs: BUILD_TIMEOUT_MS })
    expect(existsSync(plistPath)).toBe(true)
    expect(readFileSync(plistPath, 'utf8')).toContain('/opt/bun/bin:/opt/gh/bin:/opt/git/bin:/opt/claude/bin:/usr/bin:/bin')
    const launchctl = run.calls.filter((call) => call.cmd === '/bin/launchctl').map((call) => call.args[0])
    expect(launchctl).toEqual(['bootout', 'bootstrap'])
  })

  it('removes the agent', async () => {
    const { home, agentsDir, run } = setup()
    const plistPath = await installAgent(run, home, '/w/Daily', agentsDir)
    await uninstallAgent(run, agentsDir)
    expect(existsSync(plistPath)).toBe(false)
  })
})
