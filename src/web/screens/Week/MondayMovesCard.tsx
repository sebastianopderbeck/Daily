import type { MondayMove, MondayMovesPanel } from '../../../domain/mondayMoves'
import Card from '../../components/Card/Card'
import Chip from '../../components/Chip/Chip'
import styles from './MondayMovesCard.module.css'

interface MondayMovesCardProps {
  panel: MondayMovesPanel
}

interface MoveListProps {
  moves: MondayMove[]
}

const MoveList = ({ moves }: MoveListProps) => {
  if (moves.length === 0) return null
  return (
    <ul className={styles.list}>
      {moves.map((move) => (
        <li key={move.id} className={styles.move}>
          <a href={move.url} target="_blank" rel="noreferrer" className={styles.name}>
            {move.name}
          </a>
          <span className={styles.change}>
            <Chip variant={move.from.variant}>{move.from.label}</Chip>
            <span className={styles.arrow}>→</span>
            <Chip variant={move.to.variant}>{move.to.label}</Chip>
          </span>
        </li>
      ))}
    </ul>
  )
}

const MovesBody = ({ panel }: MondayMovesCardProps) => {
  if (panel.kind === 'sin-datos') return <p className={styles.empty}>Sin datos de Monday para esta semana</p>
  if (panel.kind === 'una-foto') return <p className={styles.empty}>Solo una foto de Monday esta semana: se compara cuando haya otra</p>
  return (
    <>
      <MoveList moves={panel.moves} />
      <p className={styles.unchanged}>{`${panel.unchanged} sin cambios en la semana`}</p>
    </>
  )
}

const MondayMovesCard = ({ panel }: MondayMovesCardProps) => (
  <Card title="Monday: lo que se movió" description="Estado del lunes contra el del cierre de la semana">
    <MovesBody panel={panel} />
  </Card>
)

export default MondayMovesCard
