import type { ReactNode } from 'react'
import clsx from 'clsx'
import type { StatusVariant } from '../../../domain/statusVariant'
import styles from './Chip.module.css'

interface ChipProps {
  variant: StatusVariant
  children: ReactNode
}

const Chip = ({ variant, children }: ChipProps) => (
  <span
    className={clsx(styles.chip, {
      [styles.review]: variant === 'review',
      [styles.merged]: variant === 'merged',
      [styles.progress]: variant === 'progress',
      [styles.done]: variant === 'done',
      [styles.neutral]: variant === 'neutral',
      [styles.missing]: variant === 'missing',
    })}
  >
    {children}
  </span>
)

export default Chip
