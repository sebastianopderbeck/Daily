import type { ReactNode } from 'react'
import clsx from 'clsx'
import type { DayFile, MondayItem, Topic } from '../../../domain/types'
import { routeToHash } from '../../../domain/navigation'
import { longDayLabel, shortDayLabel } from '../../../domain/dayLabels'
import { formatTimeRange } from '../../../domain/durations'
import { mondayVariant } from '../../../domain/statusVariant'
import { topicMonday, topicPullRequests, topicSteps } from '../../../domain/topicDetail'
import Card from '../../components/Card/Card'
import Chip from '../../components/Chip/Chip'
import Icon from '../../components/Icon/Icon'
import BulletList from '../../components/BulletList/BulletList'
import SessionCommand from './SessionCommand'
import styles from './TopicDetail.module.css'

interface TopicDetailProps {
  file: DayFile
  topicId: string
}

interface TopicContentProps {
  file: DayFile
  topic: Topic
}

interface BranchFactProps {
  branch: string | null
}

interface MondayItemFactsProps {
  item: MondayItem | null
}

interface TopicPageProps {
  file: DayFile
  children: ReactNode
}

const BranchFact = ({ branch }: BranchFactProps) => {
  if (!branch) return null
  return (
    <span className={styles.fact}>
      <Icon name="call_split" size={16} />
      {branch}
    </span>
  )
}

const MondayItemFacts = ({ item }: MondayItemFactsProps) => {
  if (!item) return <p className={styles.muted}>Ningún PR de este tema apunta a un item de tu sprint</p>
  return (
    <>
      <a href={item.url} target="_blank" rel="noreferrer" className={styles.itemName}>
        {item.name}
      </a>
      <dl className={styles.itemFacts}>
        <div>
          <dt>Estado</dt>
          <dd>{item.status}</dd>
        </div>
        <div>
          <dt>Grupo</dt>
          <dd>{item.group}</dd>
        </div>
      </dl>
    </>
  )
}

const TopicPage = ({ file, children }: TopicPageProps) => (
  <main className={styles.page}>
    <div className={styles.content}>
      <a href={routeToHash({ day: file.day, view: 'resumen' })} className={styles.back}>
        <Icon name="arrow_back" size={18} />
        Resumen del {longDayLabel(file.day)}
      </a>
      {children}
    </div>
  </main>
)

const TopicContent = ({ file, topic }: TopicContentProps) => {
  const steps = topicSteps(topic)
  const prs = topicPullRequests(file, topic)
  const item = topicMonday(file, topic)
  const summary = file.topicSummaries[topic.id]
  const repoName = topic.repo.split('/').at(-1) ?? topic.repo

  return (
    <>
      <div>
        <h1 className={styles.title}>{topic.name}</h1>
        <div className={styles.facts}>
          <span className={styles.fact}>
            <Icon name="folder" size={16} />
            {repoName}
          </span>
          <BranchFact branch={topic.branch} />
          <span className={styles.fact}>
            <Icon name="schedule" size={16} />
            {shortDayLabel(file.day)} · {formatTimeRange(topic.start, topic.end)}
          </span>
          {item && <Chip variant={mondayVariant(item.status)}>Monday: {item.status}</Chip>}
        </div>
      </div>

      <Card title="Para la daily" icon="record_voice_over" emphasis aside="Resumen generado por Claude">
        <p className={styles.summary}>{summary ?? 'Claude no armó un resumen para este tema.'}</p>
      </Card>

      <div className={styles.columns}>
        <div className={styles.main}>
          <Card title="Cómo se llegó" description="La sesión de Claude Code cruzada con los commits de la rama.">
            <ol className={styles.steps}>
              {steps.map((step) => (
                <li key={step.key} className={styles.step}>
                  <div className={styles.time}>{step.time}</div>
                  <div className={styles.rail}>
                    <div className={clsx(styles.dot, { [styles.dotEnd]: step.kind === 'end' })} />
                    <div className={styles.line} />
                  </div>
                  <div className={styles.stepBody}>
                    <div className={styles.stepTitle}>{step.title}</div>
                    {step.detail && <div className={styles.stepDetail}>{step.detail}</div>}
                    {step.lines.length > 0 && <BulletList lines={step.lines} className={styles.commits} emptyClassName={styles.muted} />}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className={styles.side}>
          <Card title="Pull requests" icon="merge">
            {prs.length === 0 && <p className={styles.muted}>Esta rama no tiene PR</p>}
            {prs.map((pr) => (
              <div key={pr.key} className={styles.pr}>
                <div className={styles.prHead}>
                  <a href={pr.url} target="_blank" rel="noreferrer" className={styles.prTitle}>
                    #{pr.number} {pr.title}
                  </a>
                  <Chip variant={pr.variant}>{pr.label}</Chip>
                </div>
                <div className={styles.prMeta}>
                  {pr.meta} · <span className={styles.additions}>{pr.additions}</span> <span className={styles.deletions}>{pr.deletions}</span>
                </div>
              </div>
            ))}
          </Card>
          <Card title="Item en Monday" icon="view_kanban">
            <MondayItemFacts item={item} />
          </Card>
          <Card title="Sesión de Claude" icon="terminal">
            <p className={styles.muted}>Corré esto en la terminal del repo para retomar la sesión donde quedó.</p>
            {topic.sessionIds.map((sessionId) => (
              <SessionCommand key={sessionId} sessionId={sessionId} />
            ))}
          </Card>
        </div>
      </div>
    </>
  )
}

const TopicDetail = ({ file, topicId }: TopicDetailProps) => {
  const topic = file.topics.find((candidate) => candidate.id === topicId)
  if (!topic) {
    return (
      <TopicPage file={file}>
        <p className={styles.muted}>No encontré ese tema en este día</p>
      </TopicPage>
    )
  }
  return (
    <TopicPage file={file}>
      <TopicContent file={file} topic={topic} />
    </TopicPage>
  )
}

export default TopicDetail
