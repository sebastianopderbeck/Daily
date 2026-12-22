import { parseCliArgs } from './args'

describe('parseCliArgs', () => {
  it('runs by default and opens the browser', () => {
    expect(parseCliArgs([])).toEqual({ command: 'run', noOpen: false, scheduled: false, scheduleArgs: [] })
  })

  it('reads --no-open and --day', () => {
    expect(parseCliArgs(['--no-open', '--day', '2026-12-10'])).toEqual({ command: 'run', noOpen: true, scheduled: false, scheduleArgs: [], day: '2026-12-10' })
  })

  it('reads --scheduled', () => {
    expect(parseCliArgs(['--scheduled']).scheduled).toBe(true)
  })

  it('reads the agent subcommands', () => {
    expect(parseCliArgs(['install-agent']).command).toBe('install-agent')
    expect(parseCliArgs(['uninstall-agent']).command).toBe('uninstall-agent')
  })

  it('passes everything after schedule to the schedule command', () => {
    expect(parseCliArgs(['schedule', 'lun=09:30', 'vie=no'])).toEqual({
      command: 'schedule',
      noOpen: false,
      scheduled: false,
      scheduleArgs: ['lun=09:30', 'vie=no'],
    })
    expect(parseCliArgs(['schedule'])).toEqual({ command: 'schedule', noOpen: false, scheduled: false, scheduleArgs: [] })
  })

  it('reads the week close command with --scheduled and --no-open', () => {
    expect(parseCliArgs(['semana', '--scheduled'])).toEqual({ command: 'semana', noOpen: false, scheduled: true, scheduleArgs: [] })
    expect(parseCliArgs(['semana', '--no-open']).noOpen).toBe(true)
  })

  it('rejects --day with the week close command', () => {
    expect(() => parseCliArgs(['semana', '--day', '2026-12-11'])).toThrow('--day no va con semana')
    expect(() => parseCliArgs(['--day', '2026-12-11', 'semana'])).toThrow('--day no va con semana')
  })

  it('reads the duet command and rejects --day with it', () => {
    expect(parseCliArgs(['duet', '--scheduled'])).toEqual({ command: 'duet', noOpen: false, scheduled: true, scheduleArgs: [] })
    expect(() => parseCliArgs(['duet', '--day', '2026-12-11'])).toThrow('--day no va con duet')
  })

  it('rejects a malformed day', () => {
    expect(() => parseCliArgs(['--day', '10/12'])).toThrow('--day')
  })

  it('rejects unknown arguments', () => {
    expect(() => parseCliArgs(['--abrir'])).toThrow('--abrir')
  })
})
