import Icon from '../Icon/Icon'
import styles from './EmptyState.module.css'

interface EmptyStateAction {
  label: string
  onClick: () => void
}

interface EmptyStateProps {
  message: string
  action?: EmptyStateAction
}

const EmptyState = ({ message, action }: EmptyStateProps) => (
  <main className={styles.page}>
    <Icon name="event_busy" size={40} />
    <p className={styles.message}>{message}</p>
    {action && (
      <button type="button" className={styles.action} onClick={action.onClick}>
        {action.label}
      </button>
    )}
  </main>
)

export default EmptyState
