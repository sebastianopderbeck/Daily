import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Runner } from '../collectors/run'
import { DEFAULT_SCHEDULE, agentRunTimes } from '../domain/schedule'
import { AGENT_LABEL, DUET_AGENT_LABEL, WEEK_AGENT_LABEL, installAgent, reloadAgent, uninstallAgent } from './launchAgent'
import { loadConfig } from '../collectors/config'
import { buildService, buildTimer, systemd } from './systemd'

const params = {
  bunPath: '/opt/bin/bun',
  repoDir: '/w/Daily',
  logPath: '/u/.daily/logs/daily.log',
  pathEnv: '/opt/bin:/usr/bin:/bin',
  home: '/u',
  label: AGENT_LABEL,
  jobArgs: ['semana', '--scheduled'],
  runTimes: agentRunTimes({ ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }),
}

const recordingRunner = (failing?: string): Runner & { calls: string[] } => {
  const calls: string[] = []
  const run: Runner = async (cmd, args) => {
    const binary = /command -v (\w+)/.exec(args.join(' '))?.[1]
    if (cmd === 'systemctl') calls.push(args.join(' '))
    return { code: failing && args.includes(failing) ? 1 : 0, stdout: binary ? `/opt/${binary}/bin/${binary}\n` : '', stderr: 'boom' }
  }
  return Object.assign(run, { calls })
}

const setup = (weekClose: string | null = '18:00') => {
  const home = mkdtempSync(join(tmpdir(), 'daily-systemd-home-'))
  const agentsDir = mkdtempSync(join(tmpdir(), 'daily-systemd-units-'))
  writeFileSync(
    join(home, 'config.json'),
    JSON.stringify({ workOwners: ['Acme'], workLabel: 'Acme', monday: { boards: [], inProgressLabel: 'En Desarrollo' }, weekClose }),
  )
  const unitPath = (label: string, kind: 'service' | 'timer'): string => join(agentsDir, `${label}.${kind}`)
  return { home, agentsDir, unitPath, run: recordingRunner() }
}

describe('buildTimer', () => {
  it('follows the schedule in Argentina time and catches up after being off', () => {
    const timer = buildTimer(params)
    expect(timer.match(/^OnCalendar=.*$/gm)).toEqual([
      'OnCalendar=Mon *-*-* 09:25:00 America/Argentina/Buenos_Aires',
      'OnCalendar=Tue *-*-* 10:55:00 America/Argentina/Buenos_Aires',
      'OnCalendar=Wed *-*-* 10:55:00 America/Argentina/Buenos_Aires',
      'OnCalendar=Thu *-*-* 10:55:00 America/Argentina/Buenos_Aires',
    ])
    expect(timer).toContain('Persistent=true')
  })
})

describe('buildService', () => {
  it('runs the job with bun and logs to the daily log', () => {
    const service = buildService(params)
    expect(service).toContain('ExecStart="/opt/bin/bun" "run" "/w/Daily/src/job/cli.ts" "semana" "--scheduled"')
    expect(service).toContain('Environment="PATH=/opt/bin:/usr/bin:/bin" "HOME=/u"')
    expect(service.match(/=append:\/u\/\.daily\/logs\/daily\.log$/gm)).toHaveLength(2)
  })

  it('escapes paths for systemd', () => {
    const service = buildService({ ...params, repoDir: '/w/100% $mi "Daily"' })
    expect(service).toContain('WorkingDirectory=/w/100%% $mi "Daily"')
    expect(service).toContain('"/w/100%% $$mi \\"Daily\\"/src/job/cli.ts"')
  })
})

describe('systemd agents', () => {
  it('installs and starts both timers', async () => {
    const { home, agentsDir, unitPath, run } = setup()
    const agents = await installAgent(run, home, '/w/Daily', agentsDir, systemd)
    expect(agents).toEqual({ plistPath: unitPath(AGENT_LABEL, 'timer'), weekPlistPath: unitPath(WEEK_AGENT_LABEL, 'timer'), duetPlistPath: null })
    expect(readFileSync(unitPath(AGENT_LABEL, 'service'), 'utf8')).toContain('"/opt/bun/bin/bun"')
    expect(run.calls).toEqual(
      [AGENT_LABEL, WEEK_AGENT_LABEL].flatMap((label) => ['--user daemon-reload', `--user enable ${label}.timer`, `--user restart ${label}.timer`]),
    )
  })

  it('starts the Duet timer 25 minutes before each daily and the Friday close', async () => {
    const { home, agentsDir, unitPath, run } = setup()
    const config = { ...(await loadConfig(home)), duet: { folderId: 'carpeta' } }
    await installAgent(run, home, '/w/Daily', agentsDir, systemd)
    await reloadAgent(run, config, { home, repoDir: '/w/Daily', agentsDir, scheduler: systemd })
    const timer = readFileSync(unitPath(DUET_AGENT_LABEL, 'timer'), 'utf8')
    expect(timer).toContain('OnCalendar=Mon *-*-* 10:35:00')
    expect(timer).toContain('OnCalendar=Fri *-*-* 17:35:00')
  })

  it('reloads with the new schedule and drops the Friday timer when weekClose is null', async () => {
    const { home, agentsDir, unitPath, run } = setup()
    await installAgent(run, home, '/w/Daily', agentsDir, systemd)
    const config = { ...(await loadConfig(home)), schedule: { ...DEFAULT_SCHEDULE, lun: '09:30' }, weekClose: null }
    expect(await reloadAgent(run, config, { home, repoDir: '/w/Daily', agentsDir, scheduler: systemd })).toBe(true)
    expect(readFileSync(unitPath(AGENT_LABEL, 'timer'), 'utf8')).toContain('Mon *-*-* 09:25:00')
    expect(existsSync(unitPath(WEEK_AGENT_LABEL, 'timer'))).toBe(false)
    expect(existsSync(unitPath(WEEK_AGENT_LABEL, 'service'))).toBe(false)
  })

  it('names the timer that could not be enabled', async () => {
    const { home, agentsDir } = setup(null)
    await expect(installAgent(recordingRunner('enable'), home, '/w/Daily', agentsDir, systemd)).rejects.toThrow(
      `Falló systemctl enable de ${AGENT_LABEL}: boom`,
    )
  })

  it('removes both timers and their services', async () => {
    const { home, agentsDir, unitPath, run } = setup()
    await installAgent(run, home, '/w/Daily', agentsDir, systemd)
    expect(await uninstallAgent(run, agentsDir, systemd)).toEqual({ weekAgent: true, duetAgent: false })
    expect([AGENT_LABEL, WEEK_AGENT_LABEL].some((label) => existsSync(unitPath(label, 'timer')) || existsSync(unitPath(label, 'service')))).toBe(false)
    expect(run.calls).toContain(`--user disable --now ${AGENT_LABEL}.timer`)
  })
})
