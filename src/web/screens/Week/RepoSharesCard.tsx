import type { RepoShare } from '../../../domain/weekTime'
import Card from '../../components/Card/Card'
import ShareRow from './ShareRow'
import { repoToneClass } from './repoTone'
import styles from './ShareBars.module.css'

interface RepoSharesCardProps {
  repos: RepoShare[]
}

const RepoSharesBody = ({ repos }: RepoSharesCardProps) => {
  if (repos.length === 0) return <p className={styles.empty}>No hubo sesiones de trabajo esta semana</p>
  return (
    <ul className={styles.rows}>
      {repos.map((repo) => (
        <ShareRow key={repo.repo} name={repo.repoName} time={repo.time} pct={repo.pct} pctLabel={repo.pctLabel} tone={repoToneClass(repo.tone)} />
      ))}
    </ul>
  )
}

const RepoSharesCard = ({ repos }: RepoSharesCardProps) => (
  <Card title="Por repo" description="Tiempo con Claude en la semana">
    <RepoSharesBody repos={repos} />
  </Card>
)

export default RepoSharesCard
