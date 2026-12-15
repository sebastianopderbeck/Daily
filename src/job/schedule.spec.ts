import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { RunOptions, Runner } from '../collectors/run'
import { AGENT_LABEL } from './launchAgent'
import { applySchedule } from './schedule'

const baseConfig = {
  workOwners: ['Acme'],
  workLabel: 'Acme',
  monday: { boards: [], inProgressLabel: 'En Desarrollo' },
  binaries: { bun: '/opt/bun/bin/bun', gh: '/opt/gh/bin/gh', git: '/opt/git/bin/git', claude: '/opt/claude/bin/claude' },
}

const recordingRunner = (): Runner & { calls: { cmd: string; args: string[]; opts?: RunOptions }[] } => {
  const calls: { cmd: string; args: string[]; opts?: RunOptions }[] = []
  const run = async (cmd: string, args: string[], opts?: RunOptions) => {
    calls.push({ cmd, args, opts })
    return { code: 0, stdout: '', stderr: '' }
  }
  return Object.assign(run, { calls })
}

const setup = ({ agent = false, site = false }: { agent?: boolean; site?: boolean } = {}) => {
  const home = mkdtempSync(join(tmpdir(), 'daily-schedule-home-'))
  const agentsDir = mkdtempSync(join(tmpdir(), 'daily-schedule-agents-'))
  const distDir = mkdtempSync(join(tmpdir(), 'daily-schedule-dist-'))
  writeFileSync(join(home, 'config.json'), JSON.stringify(baseConfig))
  writeFileSync(join(distDir, 'index.html'), '<!doctype html>')
  const plistPath = join(agentsDir, `${AGENT_LABEL}.plist`)
  if (agent) writeFileSync(plistPath, '<plist/>')
  if (site) {
    mkdirSync(join(home, 'site'), { recursive: true })
    writeFileSync(join(home, 'site', 'data.js'), 'window.__DAILY__ = {}\n')
  }
  const run = recordingRunner()
  const deps = { run, home, repoDir: '/w/Daily', distDir, agentsDir, now: () => new Date('2026-12-14T18:00:00Z') }
  const readConfig = () => JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')) as Record<string, unknown>
  return { deps, run, home, plistPath, readConfig }
}

describe('applySchedule', () => {
  it('shows the schedule without touching anything', async () => {
    const { deps, run, readConfig } = setup({ agent: true, site: true })
    const result = await applySchedule(deps, [])
    expect(result).toEqual({
      schedule: { lun: '11:00', mar: '11:00', mie: '11:00', jue: '11:00', vie: '11:00' },
      changed: false,
      reloaded: false,
      siteUpdated: false,
    })
    expect(readConfig()).toEqual(baseConfig)
    expect(run.calls).toEqual([])
  })

  it('saves the schedule and keeps the rest of the config', async () => {
    const { deps, readConfig } = setup()
    const result = await applySchedule(deps, ['lun=09:30', 'vie=no'])
    expect(result).toMatchObject({ changed: true, reloaded: false, siteUpdated: false })
    expect(readConfig()).toEqual({ ...baseConfig, schedule: { lun: '09:30', mar: '11:00', mie: '11:00', jue: '11:00', vie: null } })
  })

  it('reprograms an installed agent', async () => {
    const { deps, plistPath } = setup({ agent: true })
    expect((await applySchedule(deps, ['lun=09:30'])).reloaded).toBe(true)
    const plist = readFileSync(plistPath, 'utf8')
    expect(plist).toContain('<integer>9</integer>')
    expect(plist).toContain('<integer>25</integer>')
  })

  it('rebuilds and rewrites an existing site', async () => {
    const { deps, run, home } = setup({ site: true })
    expect((await applySchedule(deps, ['lun=09:30'])).siteUpdated).toBe(true)
    expect(run.calls.find((call) => call.args.join(' ') === 'run build')?.opts?.cwd).toBe('/w/Daily')
    expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toContain('"lun":"09:30"')
  })

  it('rejects an invalid schedule without saving', async () => {
    const { deps, run, home, plistPath, readConfig } = setup({ agent: true, site: true })
    await expect(applySchedule(deps, ['lun=no', 'mar=no', 'mie=no', 'jue=no', 'vie=no'])).rejects.toThrow('Elegí al menos un día con daily')
    expect(readConfig()).toEqual(baseConfig)
    expect(readFileSync(plistPath, 'utf8')).toBe('<plist/>')
    expect(readFileSync(join(home, 'site', 'data.js'), 'utf8')).toBe('window.__DAILY__ = {}\n')
    expect(existsSync(join(home, 'site', 'index.html'))).toBe(false)
    expect(run.calls).toEqual([])
  })
})
