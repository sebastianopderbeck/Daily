import type { MergedPrItem } from '../../../domain/weekPullRequests'
import Card from '../../components/Card/Card'
import styles from './PrList.module.css'

interface MergedPrsCardProps {
  items: MergedPrItem[]
}

const MergedList = ({ items }: MergedPrsCardProps) => {
  if (items.length === 0) return <p className={styles.empty}>No mergeaste PRs esta semana</p>
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.key} className={styles.item}>
          <a href={item.url} target="_blank" rel="noreferrer" className={styles.number}>
            #{item.number}
          </a>
          <div className={styles.text}>
            <div className={styles.title}>{item.title}</div>
            <div className={styles.meta}>
              <span>{item.meta} ·</span>
              <span className={styles.additions}>{item.additions}</span>
              <span className={styles.deletions}>{item.deletions}</span>
            </div>
          </div>
          <div className={styles.side}>
            <div>{item.when}</div>
            {item.claudeTime && <div>{item.claudeTime}</div>}
          </div>
        </li>
      ))}
    </ul>
  )
}

const MergedPrsCard = ({ items }: MergedPrsCardProps) => (
  <Card title="Mergeados esta semana" description="Cuándo se mergearon, cuánto tardaron desde que los abriste y cuánto tiempo les dedicaste con Claude">
    <MergedList items={items} />
  </Card>
)

export default MergedPrsCard
