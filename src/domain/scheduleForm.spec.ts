import type { DailySchedule } from './types'
import { DEFAULT_SCHEDULE } from './schedule'
import { offFieldLabel, rowsFromSchedule, scheduleCommand, scheduleFromRows, timeFieldLabel } from './scheduleForm'

const custom: DailySchedule = { ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }

describe('rowsFromSchedule', () => {
  it('names each day and keeps a time for the days without daily', () => {
    expect(rowsFromSchedule(custom)).toEqual([
      { day: 'lun', label: 'Lunes', time: '09:30', off: false },
      { day: 'mar', label: 'Martes', time: '11:00', off: false },
      { day: 'mie', label: 'Miércoles', time: '11:00', off: false },
      { day: 'jue', label: 'Jueves', time: '11:00', off: false },
      { day: 'vie', label: 'Viernes', time: '11:00', off: true },
    ])
  })

  it('goes back to the same schedule', () => {
    expect(scheduleFromRows(rowsFromSchedule(custom))).toEqual(custom)
  })
})

describe('scheduleCommand', () => {
  it('builds the command to paste in the repo', () => {
    expect(scheduleCommand(custom, '/Users/x/Daily')).toBe('cd "/Users/x/Daily" && bun run daily schedule lun=09:30 mar=11:00 mie=11:00 jue=11:00 vie=no')
  })

  it('skips the cd without the repo folder', () => {
    expect(scheduleCommand(custom, null)).toBe('bun run daily schedule lun=09:30 mar=11:00 mie=11:00 jue=11:00 vie=no')
  })
})

describe('field labels', () => {
  it('names the fields of a day', () => {
    expect(timeFieldLabel('mie')).toBe('Hora del miércoles')
    expect(offFieldLabel('mie')).toBe('Sin daily el miércoles')
  })
})
