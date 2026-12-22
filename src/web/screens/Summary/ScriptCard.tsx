import { useMemo, useState } from 'react'
import type { DailyScript } from '../../../domain/types'
import { textToScript } from '../../../domain/scriptText'
import { useEditableScript } from '../../hooks/useEditableScript'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard'
import Card from '../../components/Card/Card'
import Icon from '../../components/Icon/Icon'
import ScriptBody from './ScriptBody'
import styles from './ScriptCard.module.css'

interface ScriptCardProps {
  storageKey: string
  script: DailyScript
}

interface ResetButtonProps {
  visible: boolean
  onReset: () => void
}

const noteFor = (isEdited: boolean, script: DailyScript, isEmpty: boolean): string | null => {
  if (isEdited) return 'Editado por vos'
  if (script.source === 'rules' && !isEmpty) return 'Armado por reglas: Claude no respondió'
  if (script.source === 'duet' && !isEmpty) return 'Armado por Duet'
  return null
}

const ResetButton = ({ visible, onReset }: ResetButtonProps) => {
  if (!visible) return null
  return (
    <button type="button" className={styles.button} onClick={onReset}>
      <Icon name="restart_alt" size={18} />
      Restaurar
    </button>
  )
}

const ScriptCard = ({ storageKey, script }: ScriptCardProps) => {
  const { text, isEdited, setText, reset } = useEditableScript(storageKey, script)
  const { copied, copy } = useCopyToClipboard()
  const [isEditing, setIsEditing] = useState(false)
  const sections = useMemo(() => textToScript(text), [text])
  const isEmpty = text.trim().length === 0
  const note = noteFor(isEdited, script, isEmpty)

  const actions = (
    <>
      <ResetButton visible={isEdited} onReset={reset} />
      <button type="button" className={styles.button} onClick={() => setIsEditing((value) => !value)}>
        <Icon name={isEditing ? 'check' : 'edit'} size={18} />
        {isEditing ? 'Listo' : 'Editar'}
      </button>
      <button type="button" className={styles.button} onClick={() => copy(text)} disabled={isEmpty}>
        <Icon name={copied ? 'check' : 'content_copy'} size={18} pop={copied} />
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </>
  )

  return (
    <Card title="Qué decir en la daily" icon="record_voice_over" emphasis aside={actions}>
      <ScriptBody text={text} sections={sections} isEditing={isEditing} onChange={setText} />
      {note && <p className={styles.note}>{note}</p>}
    </Card>
  )
}

export default ScriptCard
