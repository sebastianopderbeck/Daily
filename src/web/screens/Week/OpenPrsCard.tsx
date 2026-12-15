import clsx from 'clsx'
import type { PrListItem } from '../../../domain/prPanel'
import Card from '../../components/Card/Card'
import Icon from '../../components/Icon/Icon'
import SectionLabel from '../../components/SectionLabel/SectionLabel'
import styles from './PrList.module.css'

interface OpenPrsCardProps {
  waiting: PrListItem[]
  drafts: PrListItem[]
}

interface OpenSectionProps {
  label: string
  items: PrListItem[]
}

const OpenSection = ({ label, items }: OpenSectionProps) => {
  if (items.length === 0) return null
  return (
    <>
      <SectionLabel>{`${label} · ${items.length}`}</SectionLabel>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.key} className={styles.item}>
            <a href={item.url} target="_blank" rel="noreferrer" className={styles.number}>
              #{item.number}
            </a>
            <div className={styles.text}>
              <div className={styles.title}>{item.title}</div>
              <div className={clsx(styles.meta, { [styles.metaStale]: item.stale })}>
                {item.stale && <Icon name="schedule" size={14} />}
                {item.meta}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

const OpenBody = ({ waiting, drafts }: OpenPrsCardProps) => {
  if (waiting.length === 0 && drafts.length === 0) return <p className={styles.empty}>No quedó ningún PR abierto</p>
  return (
    <>
      <OpenSection label="Esperando review" items={waiting} />
      <OpenSection label="Borradores" items={drafts} />
    </>
  )
}

const OpenPrsCard = ({ waiting, drafts }: OpenPrsCardProps) => (
  <Card title="Sigue abierto">
    <OpenBody waiting={waiting} drafts={drafts} />
  </Card>
)

export default OpenPrsCard
