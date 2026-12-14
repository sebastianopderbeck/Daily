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

  it('rejects a malformed day', () => {
    expect(() => parseCliArgs(['--day', '10/12'])).toThrow('--day')
  })

  it('rejects unknown arguments', () => {
    expect(() => parseCliArgs(['--abrir'])).toThrow('--abrir')
  })
})
