import clsx from 'clsx'
import type { DayKey, Timeline } from '../../../domain/types'
import { axisTicks, dailyLinePct, laneRows, type AxisTick, type BarRow, type LaneRow, type LaneTone } from '../../../domain/timeline'
import Card from '../../components/Card/Card'
import Icon from '../../components/Icon/Icon'
import styles from './TimelineCard.module.css'

interface TimelineCardProps {
  day: DayKey
  timeline: Timeline
  timelineAll: Timeline
  showOthers: boolean
  hiddenText: string | null
  onToggleOthers: () => void
}

interface TimelineChartProps {
  ticks: AxisTick[]
  lanes: LaneRow[]
  dailyPct: number | null
}

interface TimelineBarProps {
  bar: BarRow
  tone: LaneTone
}

interface DailyLineProps {
  pct: number | null
}

interface HiddenFooterProps {
  text: string | null
  showOthers: boolean
  onToggle: () => void
}

const toneClasses = (tone: LaneTone): string =>
  clsx({
    [styles.blue]: tone === 'blue',
    [styles.violet]: tone === 'violet',
    [styles.lilac]: tone === 'lilac',
    [styles.other]: tone === 'other',
  })

const TimelineBar = ({ bar, tone }: TimelineBarProps) => {
  const className = clsx(styles.bar, toneClasses(tone))
  const style = { left: `${bar.leftPct}%`, width: `${bar.widthPct}%`, top: bar.topPx }
  if (!bar.href) {
    return (
      <span title={bar.title} className={className} style={style}>
        {bar.label}
      </span>
    )
  }
  return (
    <a href={bar.href} title={bar.title} className={className} style={style}>
      {bar.label}
    </a>
  )
}

const DailyLine = ({ pct }: DailyLineProps) => {
  if (pct === null) return null
  return <div className={styles.dailyLine} style={{ left: `${pct}%` }} />
}

const HiddenFooter = ({ text, showOthers, onToggle }: HiddenFooterProps) => {
  if (!text) return null
  return (
    <div className={styles.footer}>
      <span className={styles.footerText}>
        <Icon name={showOthers ? 'visibility' : 'visibility_off'} size={18} />
        {text}
      </span>
      <button type="button" className={styles.toggle} onClick={onToggle}>
        {showOthers ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  )
}

const TimelineChart = ({ ticks, lanes, dailyPct }: TimelineChartProps) => {
  if (lanes.length === 0) return <p className={styles.empty}>No hubo sesiones de trabajo este día</p>
  return (
    <div className={styles.scroller}>
      <div className={styles.chart}>
        <div className={styles.row}>
          <div className={styles.laneLabel} />
          <div className={styles.axis}>
            {ticks.map((tick) => (
              <span
                key={tick.hour}
                className={clsx(styles.tick, { [styles.tickDaily]: tick.isDaily, [styles.tickLast]: tick.leftPct === 100 })}
                style={{ left: `${tick.leftPct}%` }}
              >
                {tick.label}
              </span>
            ))}
          </div>
        </div>
        {lanes.map((lane) => (
          <div key={lane.key} className={styles.row}>
            <div className={clsx(styles.laneLabel, { [styles.laneLabelMuted]: !lane.isWork })}>{lane.label}</div>
            <div className={styles.lane} style={{ height: lane.heightPx }}>
              <DailyLine pct={dailyPct} />
              {lane.bars.map((bar) => (
                <TimelineBar key={bar.key} bar={bar} tone={lane.tone} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const TimelineCard = ({ day, timeline, timelineAll, showOthers, hiddenText, onToggleOthers }: TimelineCardProps) => {
  const shown = showOthers ? timelineAll : timeline
  const lanes = laneRows(shown, day)
  const legend = lanes.filter((lane) => lane.isWork)

  const legendNode = (
    <>
      {legend.map((lane) => (
        <span key={lane.key} className={styles.legendItem}>
          <span className={clsx(styles.swatch, toneClasses(lane.tone))} />
          {lane.label}
        </span>
      ))}
    </>
  )

  return (
    <Card title="Tu día con Claude" aside={legendNode}>
      <TimelineChart ticks={axisTicks(shown)} lanes={lanes} dailyPct={dailyLinePct(shown)} />
      <HiddenFooter text={hiddenText} showOthers={showOthers} onToggle={onToggleOthers} />
    </Card>
  )
}

export default TimelineCard
