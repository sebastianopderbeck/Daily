import type { StatTile } from '../../../domain/daySummary'
import styles from './StatTiles.module.css'

interface StatTilesProps {
  tiles: StatTile[]
}

const StatTiles = ({ tiles }: StatTilesProps) => (
  <div className={styles.tiles}>
    {tiles.map(({ id, label, value, detail }) => (
      <div key={id} className={styles.tile}>
        <div className={styles.label}>{label}</div>
        <div className={styles.value}>{value}</div>
        <div className={styles.detail}>{detail}</div>
      </div>
    ))}
  </div>
)

export default StatTiles
