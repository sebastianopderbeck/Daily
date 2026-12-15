import clsx from 'clsx'
import type { StatTile, TileComparison } from '../../../domain/daySummary'
import styles from './StatTiles.module.css'

interface StatTilesProps {
  tiles: StatTile[]
}

interface TileDetailProps {
  detail: string
  comparison?: TileComparison
  alert?: boolean
}

const TileDetail = ({ detail, comparison, alert = false }: TileDetailProps) => {
  const className = clsx(styles.detail, { [styles.alert]: alert })
  if (!comparison) return <div className={className}>{detail}</div>
  return (
    <div className={className}>
      <span
        className={clsx(styles.comparison, {
          [styles.good]: comparison.tone === 'good',
          [styles.bad]: comparison.tone === 'bad',
          [styles.neutral]: comparison.tone === 'neutral',
        })}
      >
        {comparison.text}
      </span>
      {detail && ` · ${detail}`}
    </div>
  )
}

const StatTiles = ({ tiles }: StatTilesProps) => (
  <div className={styles.tiles}>
    {tiles.map(({ id, label, value, detail, comparison, alert }) => (
      <div key={id} className={styles.tile}>
        <div className={styles.label}>{label}</div>
        <div className={styles.value}>{value}</div>
        <TileDetail detail={detail} comparison={comparison} alert={alert} />
      </div>
    ))}
  </div>
)

export default StatTiles
