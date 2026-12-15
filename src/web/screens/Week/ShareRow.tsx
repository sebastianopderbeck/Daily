import clsx from 'clsx'
import styles from './ShareBars.module.css'

interface ShareRowProps {
  name: string
  time: string
  pct: number
  pctLabel: string
  tone: string
}

const ShareRow = ({ name, time, pct, pctLabel, tone }: ShareRowProps) => (
  <li className={styles.row}>
    <span className={styles.name} title={name}>
      {name}
    </span>
    <span className={styles.track} aria-hidden="true">
      <span className={clsx(styles.fill, tone)} style={{ '--relleno': pct }} />
    </span>
    <span className={styles.numbers}>{`${time} · ${pctLabel}`}</span>
  </li>
)

export default ShareRow
