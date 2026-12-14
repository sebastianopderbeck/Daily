import type { ReactNode } from 'react'
import clsx from 'clsx'
import type { PrListItem, PrPanel } from '../../../domain/prPanel'
import Card from '../../components/Card/Card'
import ErrorNote from '../../components/ErrorNote/ErrorNote'
import Icon from '../../components/Icon/Icon'
import SectionLabel from '../../components/SectionLabel/SectionLabel'
import styles from './PullRequestsPanel.module.css'

interface PullRequestsPanelProps {
  panel: PrPanel
  error: string | null
}

interface PrSectionProps {
  label: string
  items: PrListItem[]
  merged?: boolean
  children?: ReactNode
}

interface MoreLinkProps {
  url: string
  total: number
  shown: number
}

interface PrListProps {
  items: PrListItem[]
  merged?: boolean
}

const PrList = ({ items, merged = false }: PrListProps) => (
  <ul className={styles.list}>
    {items.map((item) => (
      <li key={item.key} className={styles.item}>
        <a href={item.url} target="_blank" rel="noreferrer" className={clsx(styles.number, { [styles.numberMerged]: merged })}>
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
)

const PrSection = ({ label, items, merged = false, children }: PrSectionProps) => {
  if (items.length === 0) return null
  return (
    <>
      <SectionLabel>{label}</SectionLabel>
      <PrList items={items} merged={merged} />
      {children}
    </>
  )
}

const MoreLink = ({ url, total, shown }: MoreLinkProps) => {
  if (total <= shown) return null
  return (
    <a href={url} target="_blank" rel="noreferrer" className={styles.more}>
      Ver los {total} en GitHub
    </a>
  )
}

const PanelBody = ({ panel, error }: PullRequestsPanelProps) => {
  if (error) return <ErrorNote message={`GitHub no respondió: ${error}`} />
  const isEmpty = panel.waiting.length === 0 && panel.drafts.length === 0 && panel.merged.length === 0
  if (isEmpty) return <p className={styles.empty}>No tenés PRs abiertos ni mergeados ese día</p>
  return (
    <>
      <PrSection label={`Esperando review · ${panel.waitingTotal}`} items={panel.waiting}>
        <MoreLink url={panel.moreUrl} total={panel.waitingTotal} shown={panel.waiting.length} />
      </PrSection>
      <PrSection label={`Borradores · ${panel.drafts.length}`} items={panel.drafts} />
      <PrSection label={`Mergeados ese día · ${panel.merged.length}`} items={panel.merged} merged />
    </>
  )
}

const PullRequestsPanel = ({ panel, error }: PullRequestsPanelProps) => (
  <Card title="Pull requests" icon="merge" aside="GitHub · tuyos">
    <PanelBody panel={panel} error={error} />
  </Card>
)

export default PullRequestsPanel
