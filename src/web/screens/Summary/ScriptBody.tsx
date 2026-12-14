import type { ScriptSections } from '../../../domain/scriptText'
import type { IconName } from '../../components/Icon/icons'
import BulletList from '../../components/BulletList/BulletList'
import SectionLabel from '../../components/SectionLabel/SectionLabel'
import styles from './ScriptCard.module.css'

interface ScriptBodyProps {
  text: string
  sections: ScriptSections
  isEditing: boolean
  onChange: (text: string) => void
}

const COLUMNS: { key: keyof ScriptSections; title: string; icon: IconName }[] = [
  { key: 'ayer', title: 'Ayer', icon: 'history' },
  { key: 'hoy', title: 'Hoy', icon: 'today' },
  { key: 'necesito', title: 'Necesito', icon: 'front_hand' },
]

const ScriptBody = ({ text, sections, isEditing, onChange }: ScriptBodyProps) => {
  if (isEditing) {
    return <textarea className={styles.editor} aria-label="Texto para la daily" value={text} onChange={(event) => onChange(event.target.value)} rows={12} />
  }
  if (text.trim().length === 0) return <p className={styles.empty}>No hubo sesiones de trabajo este día</p>
  const columns = COLUMNS.map((column) => ({ ...column, lines: sections[column.key] }))
  return (
    <div className={styles.columns}>
      {columns.map(({ key, title, icon, lines }) => (
        <div key={key} className={styles.column}>
          <SectionLabel icon={icon}>{title}</SectionLabel>
          <BulletList lines={lines} className={styles.list} emptyClassName={styles.none} />
        </div>
      ))}
    </div>
  )
}

export default ScriptBody
