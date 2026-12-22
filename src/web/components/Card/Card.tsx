import type { ReactNode } from 'react'
import clsx from 'clsx'
import Icon from '../Icon/Icon'
import type { IconName } from '../Icon/icons'
import styles from './Card.module.css'

interface CardProps {
  title: string
  icon?: IconName
  aside?: ReactNode
  description?: string
  emphasis?: boolean
  flush?: boolean
  focusableTitleId?: string
  children: ReactNode
}

const Card = ({ title, icon, aside, description, emphasis = false, flush = false, focusableTitleId, children }: CardProps) => (
  <section className={clsx(styles.card, { [styles.emphasis]: emphasis, [styles.flush]: flush })}>
    <div className={styles.head}>
      <div>
        <h2 id={focusableTitleId} className={styles.title} tabIndex={focusableTitleId ? -1 : undefined}>
          {icon && <Icon name={icon} size={emphasis ? 24 : 22} />}
          {title}
        </h2>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {aside && <div className={styles.aside}>{aside}</div>}
    </div>
    {children}
  </section>
)

export default Card
