import clsx from 'clsx'
import { iconPaths, type IconName } from './icons'
import styles from './Icon.module.css'

interface IconProps {
  name: IconName
  size?: number
  pop?: boolean
}

const Icon = ({ name, size = 20, pop = false }: IconProps) => {
  const paths = iconPaths(name)
  return (
    <svg className={clsx(styles.icon, { [styles.pop]: pop })} aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 -960 960 960">
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}

export default Icon
