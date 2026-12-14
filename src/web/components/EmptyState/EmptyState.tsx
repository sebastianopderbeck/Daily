import Icon from '../Icon/Icon'
import styles from './EmptyState.module.css'

interface EmptyStateProps {
  message: string
}

const EmptyState = ({ message }: EmptyStateProps) => (
  <main className={styles.page}>
    <Icon name="event_busy" size={40} />
    <p className={styles.message}>{message}</p>
  </main>
)

export default EmptyState
