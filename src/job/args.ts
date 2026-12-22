import type { DayKey } from '../domain/types'

export type CliCommand = 'run' | 'install-agent' | 'uninstall-agent' | 'schedule' | 'semana' | 'duet'

export interface CliArgs {
  command: CliCommand
  noOpen: boolean
  scheduled: boolean
  scheduleArgs: string[]
  day?: DayKey
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const WEEK_COMMAND = 'semana'
const DUET_COMMAND = 'duet'
const SUBCOMMANDS = new Set<string>(['install-agent', 'uninstall-agent', WEEK_COMMAND, DUET_COMMAND])
const SCHEDULE_COMMAND = 'schedule'

const isSubcommand = (value: string): value is Exclude<CliCommand, 'run' | 'schedule'> => SUBCOMMANDS.has(value)

export const parseCliArgs = (argv: string[]): CliArgs => {
  const parsed: CliArgs = { command: 'run', noOpen: false, scheduled: false, scheduleArgs: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? ''
    if (arg === SCHEDULE_COMMAND) return { ...parsed, command: SCHEDULE_COMMAND, scheduleArgs: argv.slice(index + 1) }
    if (arg === '--no-open') {
      parsed.noOpen = true
    } else if (arg === '--scheduled') {
      parsed.scheduled = true
    } else if (arg === '--day') {
      const value = argv[index + 1] ?? ''
      if (!DAY_PATTERN.test(value)) throw new Error('--day espera una fecha YYYY-MM-DD')
      parsed.day = value
      index += 1
    } else if (isSubcommand(arg)) {
      parsed.command = arg
    } else {
      throw new Error(`Argumento desconocido: ${arg}`)
    }
  }
  if ((parsed.command === WEEK_COMMAND || parsed.command === DUET_COMMAND) && parsed.day) throw new Error(`--day no va con ${parsed.command}`)
  return parsed
}
