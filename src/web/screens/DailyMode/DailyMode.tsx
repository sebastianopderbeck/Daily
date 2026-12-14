import { useMemo } from 'react'
import clsx from 'clsx'
import type { DayFile } from '../../../domain/types'
import { textToScript, type ScriptSections } from '../../../domain/scriptText'
import { dailyFootnote } from '../../../domain/daySummary'
import { longDayLabel, weekdayLabel } from '../../../domain/dayLabels'
import { dayKeyOf } from '../../../domain/days'
import { DAILY_HOUR, DAILY_TIMER_SECONDS } from '../../../domain/thresholds'
import { useEditableScript } from '../../hooks/useEditableScript'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard'
import { useCountdown } from '../../hooks/useCountdown'
import Icon from '../../components/Icon/Icon'
import BulletList from '../../components/BulletList/BulletList'
import type { IconName } from '../../components/Icon/icons'
import styles from './DailyMode.module.css'

interface DailyModeProps {
  file: DayFile
  onBack: () => void
}

const BLOCKS: { key: keyof ScriptSections; title: string; icon: IconName }[] = [
  { key: 'ayer', title: 'Ayer', icon: 'history' },
  { key: 'hoy', title: 'Hoy', icon: 'today' },
  { key: 'necesito', title: 'Necesito', icon: 'front_hand' },
]

const DailyMode = ({ file, onBack }: DailyModeProps) => {
  const { text } = useEditableScript(file.day, file.script)
  const sections = useMemo(() => textToScript(text), [text])
  const { label, running, start } = useCountdown(DAILY_TIMER_SECONDS)
  const { copied, copy } = useCopyToClipboard()
  const blocks = BLOCKS.map((block) => ({ ...block, lines: sections[block.key] }))
  const meetingDay = dayKeyOf(new Date(file.generatedAt))
  const timerLabel = running ? `Cronómetro, quedan ${label}` : `Cronómetro, ${label}. Tocá para empezar`

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <div className={styles.toolbar}>
          <button type="button" className={styles.back} onClick={onBack}>
            <Icon name="arrow_back" />
            Volver al resumen
          </button>
          <div className={styles.actions}>
            <button type="button" className={clsx(styles.timer, { [styles.timerRunning]: running })} aria-label={timerLabel} onClick={start}>
              <Icon name="timer" />
              {label}
            </button>
            <button type="button" className={styles.copy} onClick={() => copy(text)}>
              <Icon name={copied ? 'check' : 'content_copy'} size={18} />
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
        <div>
          <div className={styles.eyebrow}>
            Tu turno · {longDayLabel(meetingDay)}, {DAILY_HOUR}:00
          </div>
          <h1 className={styles.title}>Qué hice el {weekdayLabel(file.day)}</h1>
        </div>
        <div className={styles.blocks}>
          {blocks.map(({ key, title, icon, lines }) => (
            <div key={key} className={styles.block}>
              <div className={styles.blockTitle}>
                <Icon name={icon} />
                {title}
              </div>
              <BulletList lines={lines} className={styles.lines} emptyClassName={styles.none} />
            </div>
          ))}
        </div>
        <p className={styles.footnote}>
          <Icon name="star_shine" size={18} />
          {dailyFootnote(file)}
        </p>
      </div>
    </main>
  )
}

export default DailyMode
