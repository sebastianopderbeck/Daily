import { useCallback, useMemo, useState } from 'react'
import type { DailySchedule, ScheduleDay } from '../../domain/types'
import { scheduleError } from '../../domain/schedule'
import { rowsFromSchedule, scheduleCommand, scheduleFromRows, type ScheduleRow } from '../../domain/scheduleForm'

interface ScheduleForm {
  rows: ScheduleRow[]
  setTime: (day: ScheduleDay, time: string) => void
  toggleOff: (day: ScheduleDay) => void
  error: string | null
  command: string
}

export const useScheduleForm = (schedule: DailySchedule, repoDir: string | null): ScheduleForm => {
  const [rows, setRows] = useState<ScheduleRow[]>(() => rowsFromSchedule(schedule))

  const setTime = useCallback((day: ScheduleDay, time: string): void => {
    setRows((current) => current.map((row) => (row.day === day ? { ...row, time } : row)))
  }, [])

  const toggleOff = useCallback((day: ScheduleDay): void => {
    setRows((current) => current.map((row) => (row.day === day ? { ...row, off: !row.off } : row)))
  }, [])

  const edited = useMemo(() => scheduleFromRows(rows), [rows])

  return { rows, setTime, toggleOff, error: scheduleError(edited), command: scheduleCommand(edited, repoDir) }
}
