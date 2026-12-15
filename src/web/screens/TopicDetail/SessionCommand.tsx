import { useCopyToClipboard } from '../../hooks/useCopyToClipboard'
import Icon from '../../components/Icon/Icon'
import styles from './TopicDetail.module.css'

interface SessionCommandProps {
  sessionId: string
}

const SessionCommand = ({ sessionId }: SessionCommandProps) => {
  const { copied, copy } = useCopyToClipboard()
  const command = `claude --resume ${sessionId}`
  return (
    <div className={styles.command}>
      <code className={styles.code}>{command}</code>
      <button type="button" className={styles.commandButton} onClick={() => copy(command)}>
        <Icon name={copied ? 'check' : 'content_copy'} size={18} pop={copied} />
        {copied ? 'Copiado' : 'Copiar comando'}
      </button>
    </div>
  )
}

export default SessionCommand
