import type { ReactNode } from 'react'
import Icon from '../Icon/Icon'
import type { IconName } from '../Icon/icons'
import styles from './SectionLabel.module.css'

interface SectionLabelProps {
  icon?: IconName
  children: ReactNode
}

const SectionLabel = ({ icon, children }: SectionLabelProps) => (
  <div className={styles.label}>
    {icon && <Icon name={icon} size={18} />}
    {children}
  </div>
)

export default SectionLabel
