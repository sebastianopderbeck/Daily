import Icon from '../Icon/Icon'
import styles from './ErrorNote.module.css'

interface ErrorNoteProps {
  message: string
}

const ErrorNote = ({ message }: ErrorNoteProps) => (
  <p className={styles.note} role="status">
    <Icon name="error" size={18} />
    {message}
  </p>
)

export default ErrorNote
