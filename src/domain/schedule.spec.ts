import type { DailySchedule } from './types'
import {
  DEFAULT_SCHEDULE,
  agentRunTimes,
  dailyAtOn,
  dailyMinutesOn,
  formatSchedule,
  isLateRun,
  parseDailyTime,
  parseSchedule,
  parseScheduleArgs,
  scheduleOrDefault,
  scheduleDayOf,
  scheduleError,
  targetDaily,
} from './schedule'

const custom: DailySchedule = { ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }

describe('parseDailyTime', () => {
  it('reads strict HH:MM times from 00:05', () => {
    expect(parseDailyTime('09:30')).toBe(570)
    expect(parseDailyTime('00:05')).toBe(5)
    expect(parseDailyTime('23:59')).toBe(1439)
    expect([parseDailyTime('9:30'), parseDailyTime('24:00'), parseDailyTime('00:04'), parseDailyTime('11')]).toEqual([null, null, null, null])
  })
})

describe('scheduleDayOf', () => {
  it('names business days and leaves the weekend out', () => {
    expect(scheduleDayOf('2026-12-14')).toBe('lun')
    expect(scheduleDayOf('2026-12-16')).toBe('mie')
    expect(scheduleDayOf('2026-12-12')).toBeNull()
    expect(scheduleDayOf('2026-12-13')).toBeNull()
  })
})

describe('dailyAtOn', () => {
  it('places the daily of a business day in Argentina time', () => {
    expect(dailyAtOn(DEFAULT_SCHEDULE, '2026-12-14')).toEqual(new Date('2026-12-14T14:00:00Z'))
    expect(dailyAtOn(custom, '2026-12-14')).toEqual(new Date('2026-12-14T12:30:00Z'))
    expect(dailyAtOn(DEFAULT_SCHEDULE, '2026-12-12')).toBeNull()
    expect(dailyAtOn(custom, '2026-12-11')).toBeNull()
  })

  it('gives the minutes of the daily for the timeline', () => {
    expect(dailyMinutesOn(custom, '2026-12-14')).toBe(570)
    expect(dailyMinutesOn(custom, '2026-12-11')).toBeNull()
  })
})

describe('parseSchedule', () => {
  it('names the first invalid field', () => {
    expect(parseSchedule(undefined)).toEqual({ field: 'schedule' })
    expect(parseSchedule({ ...DEFAULT_SCHEDULE, mie: '25:00' })).toEqual({ field: 'schedule.mie' })
    expect(parseSchedule({ lun: '11:00' })).toEqual({ field: 'schedule.mar' })
    expect(parseSchedule(custom)).toEqual({ schedule: custom })
  })
})

describe('scheduleError', () => {
  it('asks for at least one daily and valid times', () => {
    expect(scheduleError(DEFAULT_SCHEDULE)).toBeNull()
    expect(scheduleError({ lun: null, mar: null, mie: null, jue: null, vie: null })).toBe('Elegí al menos un día con daily')
    expect(scheduleError({ ...DEFAULT_SCHEDULE, jue: '7' })).toBe('El horario del jueves no es válido (HH:MM, desde 00:05)')
  })
})

describe('parseScheduleArgs', () => {
  it('merges the command arguments into the current schedule', () => {
    expect(parseScheduleArgs(['lun=09:30', 'vie=no'], DEFAULT_SCHEDULE)).toEqual(custom)
  })

  it('rejects what it does not understand', () => {
    expect(() => parseScheduleArgs(['sab=10:00'], DEFAULT_SCHEDULE)).toThrow('No entiendo "sab=10:00": usá lun=10:30 o vie=no')
    expect(() => parseScheduleArgs(['lun'], DEFAULT_SCHEDULE)).toThrow('No entiendo "lun": usá lun=10:30 o vie=no')
  })

  it('rejects invalid schedules', () => {
    expect(() => parseScheduleArgs(['lun=25:00'], DEFAULT_SCHEDULE)).toThrow('El horario del lunes no es válido (HH:MM, desde 00:05)')
    expect(() => parseScheduleArgs(['lun=no', 'mar=no', 'mie=no', 'jue=no', 'vie=no'], DEFAULT_SCHEDULE)).toThrow('Elegí al menos un día con daily')
  })
})

describe('formatSchedule', () => {
  it('prints the schedule', () => {
    expect(formatSchedule(custom)).toBe('lun 09:30 · mar 11:00 · mie 11:00 · jue 11:00 · vie sin daily')
  })
})

describe('agentRunTimes', () => {
  it('runs the agent five minutes before every daily', () => {
    expect(agentRunTimes(custom)).toEqual([
      { weekday: 1, hour: 9, minute: 25 },
      { weekday: 2, hour: 10, minute: 55 },
      { weekday: 3, hour: 10, minute: 55 },
      { weekday: 4, hour: 10, minute: 55 },
    ])
  })

  it('takes another lead and never goes before midnight', () => {
    const only = { lun: '12:00', mar: '00:10', mie: null, jue: null, vie: null }
    expect(agentRunTimes(only, 25)).toEqual([
      { weekday: 1, hour: 11, minute: 35 },
      { weekday: 2, hour: 0, minute: 0 },
    ])
  })

  it('borrows the hour for a daily on the hour', () => {
    expect(agentRunTimes({ lun: '00:05', mar: null, mie: null, jue: null, vie: null })).toEqual([{ weekday: 1, hour: 0, minute: 0 }])
  })
})

describe('targetDaily', () => {
  it('targets the daily in progress or the next one', () => {
    expect(targetDaily(DEFAULT_SCHEDULE, new Date('2026-12-14T13:55:00Z'))).toBe('2026-12-14')
    expect(targetDaily(DEFAULT_SCHEDULE, new Date('2026-12-14T14:59:00Z'))).toBe('2026-12-14')
    expect(targetDaily(DEFAULT_SCHEDULE, new Date('2026-12-14T18:00:00Z'))).toBe('2026-12-15')
    expect(targetDaily(custom, new Date('2026-12-10T18:00:00Z'))).toBe('2026-12-14')
  })
})

describe('isLateRun', () => {
  it('is late one hour after the daily or on a day without one', () => {
    expect(isLateRun(DEFAULT_SCHEDULE, new Date('2026-12-14T14:59:00Z'))).toBe(false)
    expect(isLateRun(DEFAULT_SCHEDULE, new Date('2026-12-14T15:00:00Z'))).toBe(true)
    expect(isLateRun(custom, new Date('2026-12-11T13:00:00Z'))).toBe(true)
  })
})

describe('scheduleOrDefault', () => {
  it('keeps a valid schedule and falls back to the default', () => {
    const custom: DailySchedule = { ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }
    expect(scheduleOrDefault(custom)).toEqual(custom)
    expect(scheduleOrDefault(undefined)).toEqual(DEFAULT_SCHEDULE)
    expect(scheduleOrDefault({ lun: '25:00' })).toEqual(DEFAULT_SCHEDULE)
  })
})
