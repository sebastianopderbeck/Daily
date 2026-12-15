import clsx from 'clsx'
import { useId, useRef, type CSSProperties, type RefObject } from 'react'
import type { DayKey, DayStrip, PeriodKind } from '../../../domain/types'
import type { StoryMark } from '../../../domain/storyMarks'
import { stripCharts, stripLegend, type AxisTick, type BarHint, type BarRow, type BarTone, type LaneRow } from '../../../domain/timeline'
import Card from '../../components/Card/Card'
import Icon from '../../components/Icon/Icon'
import { usePopoverOpen } from '../../hooks/usePopoverOpen'
import { supportsInterestInvokers } from '../../platform/interestInvokers'
import styles from './TimelineCard.module.css'

interface TimelineCardProps {
  title: string
  emptyText: string
  period: PeriodKind
  day: DayKey
  strips: DayStrip[]
  marks: Map<string, StoryMark>
  showOthers: boolean
  hiddenText: string | null
  onToggleOthers: () => void
}

interface TimelineChartProps {
  label: string | null
  ticks: AxisTick[]
  lanes: LaneRow[]
  dailyPct: number | null
}

interface TimelineBarProps {
  bar: BarRow
}

interface BarLookProps {
  bar: BarRow
  className: string
  style: CSSProperties
}

interface HintPopoverProps {
  id: string
  hint: BarHint
  popoverRef: RefObject<HTMLDivElement>
}

interface DailyLineProps {
  pct: number | null
}

interface HiddenFooterProps {
  text: string | null
  showOthers: boolean
  onToggle: () => void
}

const toneClasses = (tone: BarTone): string =>
  clsx({
    [styles.progress]: tone === 'progress',
    [styles.review]: tone === 'review',
    [styles.done]: tone === 'done',
    [styles.neutral]: tone === 'neutral',
    [styles.missing]: tone === 'missing',
    [styles.sinPr]: tone === 'sin-pr',
    [styles.other]: tone === 'other',
  })

const HintPopover = ({ id, hint, popoverRef }: HintPopoverProps) => (
  <div ref={popoverRef} id={id} popover="hint" role="tooltip" className={styles.hint}>
    <p className={styles.hintName}>{hint.name}</p>
    {hint.time && <p className={styles.hintLine}>{hint.time}</p>}
    {hint.detail && <p className={styles.hintLine}>{hint.detail}</p>}
  </div>
)

const TitledBar = ({ bar, className, style }: BarLookProps) => {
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

const TimelineBar = ({ bar }: TimelineBarProps) => {
  const hintId = useId()
  const hintRef = useRef<HTMLDivElement>(null)
  const isHintOpen = usePopoverOpen(hintRef)
  const className = clsx(styles.bar, toneClasses(bar.tone))
  const style = { left: `${bar.leftPct}%`, width: `${bar.widthPct}%`, top: bar.topPx }
  if (!supportsInterestInvokers()) return <TitledBar bar={bar} className={className} style={style} />

  const hintRelation = bar.label ? { 'aria-describedby': hintId } : { 'aria-labelledby': hintId }
  const hint = <HintPopover id={hintId} hint={bar.hint} popoverRef={hintRef} />
  if (!bar.href) {
    return (
      <>
        <button
          type="button"
          interestfor={hintId}
          popovertarget={hintId}
          popovertargetaction="show"
          aria-expanded={isHintOpen}
          className={clsx(className, styles.barButton)}
          style={style}
          {...hintRelation}
        >
          {bar.label}
        </button>
        {hint}
      </>
    )
  }
  return (
    <>
      <a href={bar.href} interestfor={hintId} className={className} style={style} {...hintRelation}>
        {bar.label}
      </a>
      {hint}
    </>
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

const TimelineChart = ({ label, ticks, lanes, dailyPct }: TimelineChartProps) => (
  <div className={styles.scroller}>
    {label && <div className={styles.stripLabel}>{label}</div>}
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
              <TimelineBar key={bar.key} bar={bar} />
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
)

const TimelineCard = ({ title, emptyText, period, day, strips, marks, showOthers, hiddenText, onToggleOthers }: TimelineCardProps) => {
  const charts = stripCharts(strips, showOthers, period, day, marks)
  const legend = stripLegend(charts)

  const legendNode = (
    <>
      {legend.map((entry) => (
        <span key={entry.key} className={styles.legendItem}>
          <span className={clsx(styles.swatch, toneClasses(entry.tone))} />
          {entry.label}
        </span>
      ))}
    </>
  )

  return (
    <Card title={title} aside={legendNode}>
      {charts.length === 0 && <p className={styles.empty}>{emptyText}</p>}
      {charts.map((chart) => (
        <TimelineChart key={chart.key} label={chart.label} ticks={chart.ticks} lanes={chart.lanes} dailyPct={chart.dailyPct} />
      ))}
      <HiddenFooter text={hiddenText} showOthers={showOthers} onToggle={onToggleOthers} />
    </Card>
  )
}

export default TimelineCard
