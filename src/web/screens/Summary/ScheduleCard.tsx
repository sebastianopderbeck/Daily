import type { DailySchedule, ScheduleDay } from '../../../domain/types'
import { offFieldLabel, timeFieldLabel, type ScheduleRow } from '../../../domain/scheduleForm'
import { useScheduleForm } from '../../hooks/useScheduleForm'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard'
import Card from '../../components/Card/Card'
import Icon from '../../components/Icon/Icon'
import ErrorNote from '../../components/ErrorNote/ErrorNote'
import styles from './ScheduleCard.module.css'

interface ScheduleCardProps {
  schedule: DailySchedule
  repoDir: string | null
}

interface ScheduleDayFieldProps {
  row: ScheduleRow
  onTime: (day: ScheduleDay, time: string) => void
  onToggleOff: (day: ScheduleDay) => void
}

const ScheduleDayField = ({ row, onTime, onToggleOff }: ScheduleDayFieldProps) => (
  <div className={styles.day}>
    <span className={styles.dayName}>{row.label}</span>
    <input
      type="time"
      className={styles.time}
      aria-label={timeFieldLabel(row.day)}
      value={row.time}
      disabled={row.off}
      onChange={(event) => onTime(row.day, event.target.value)}
    />
    <label className={styles.off}>
      <input type="checkbox" aria-label={offFieldLabel(row.day)} checked={row.off} onChange={() => onToggleOff(row.day)} />
      Sin daily
    </label>
  </div>
)

const ScheduleCard = ({ schedule, repoDir }: ScheduleCardProps) => {
  const { rows, setTime, toggleOff, error, command } = useScheduleForm(schedule, repoDir)
  const { copied, copy } = useCopyToClipboard()

  return (
    <Card title="Horario de la daily" icon="schedule">
      <div className={styles.days}>
        {rows.map((row) => (
          <ScheduleDayField key={row.day} row={row} onTime={setTime} onToggleOff={toggleOff} />
        ))}
      </div>
      {error && <ErrorNote message={error} />}
      <div className={styles.command}>
        <code className={styles.code}>{command}</code>
        <button type="button" className={styles.button} onClick={() => copy(command)} disabled={error !== null}>
          <Icon name={copied ? 'check' : 'content_copy'} size={18} pop={copied} />
          {copied ? 'Copiado' : 'Copiar comando'}
        </button>
      </div>
      <p className={styles.help}>Pegalo en la terminal: guarda el horario y reprograma el agente.</p>
    </Card>
  )
}

export default ScheduleCard
