import { mkdir, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Runner } from '../collectors/run'
import type { AgentRunTime } from '../domain/schedule'
import type { AgentParams, AgentScheduler } from './launchAgent'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TIMEZONE = 'America/Argentina/Buenos_Aires'

const twoDigits = (value: number): string => String(value).padStart(2, '0')

const calendarOf = ({ weekday, hour, minute }: AgentRunTime): string =>
  `OnCalendar=${WEEKDAYS[weekday]} *-*-* ${twoDigits(hour)}:${twoDigits(minute)}:00 ${TIMEZONE}`

const escapeSpecifiers = (value: string): string => value.replace(/%/g, '%%')

const quote = (value: string): string => `"${escapeSpecifiers(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

const quoteArg = (value: string): string => quote(value).replace(/\$/g, '$$$$')

export const buildService = ({ bunPath, repoDir, logPath, pathEnv, home, label, jobArgs }: AgentParams): string => `[Unit]
Description=${label}

[Service]
Type=oneshot
WorkingDirectory=${escapeSpecifiers(repoDir)}
Environment=${quote(`PATH=${pathEnv}`)} ${quote(`HOME=${home}`)}
ExecStart=${[bunPath, 'run', join(repoDir, 'src', 'job', 'cli.ts'), ...jobArgs].map(quoteArg).join(' ')}
StandardOutput=append:${escapeSpecifiers(logPath)}
StandardError=append:${escapeSpecifiers(logPath)}
`

export const buildTimer = ({ label, runTimes }: Pick<AgentParams, 'label' | 'runTimes'>): string => `[Unit]
Description=${label}

[Timer]
${runTimes.map(calendarOf).join('\n')}
Persistent=true

[Install]
WantedBy=timers.target
`

const systemctl = (run: Runner, ...args: string[]) => run('systemctl', ['--user', ...args])

const timerOf = (label: string): string => `${label}.timer`

const servicePathIn = (agentsDir: string, label: string): string => join(agentsDir, `${label}.service`)

const timerPathIn = (agentsDir: string, label: string): string => join(agentsDir, timerOf(label))

const check = async (run: Runner, label: string, ...args: string[]): Promise<void> => {
  const result = await systemctl(run, ...args)
  if (result.code !== 0) throw new Error(`Falló systemctl ${args[0]} de ${label}: ${result.stderr.trim()}`)
}

export const systemd: AgentScheduler = {
  shell: ['/bin/sh', '-c'],
  agentsDir: () => join(homedir(), '.config', 'systemd', 'user'),
  pathIn: timerPathIn,
  load: async (run, agentsDir, params) => {
    const { label } = params
    await mkdir(agentsDir, { recursive: true })
    await writeFile(servicePathIn(agentsDir, label), buildService(params))
    await writeFile(timerPathIn(agentsDir, label), buildTimer(params))
    await check(run, label, 'daemon-reload')
    await check(run, label, 'enable', timerOf(label))
    await check(run, label, 'restart', timerOf(label))
  },
  unload: async (run, agentsDir, label) => {
    await systemctl(run, 'disable', '--now', timerOf(label))
    await Promise.all([servicePathIn, timerPathIn].map((pathIn) => rm(pathIn(agentsDir, label), { force: true })))
    await systemctl(run, 'daemon-reload')
  },
}
