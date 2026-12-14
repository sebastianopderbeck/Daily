import { keyedLines } from '../../../domain/scriptText'

interface BulletListProps {
  lines: string[]
  className: string
  emptyClassName: string
  emptyText?: string
}

const BulletList = ({ lines, className, emptyClassName, emptyText = 'Nada para destacar' }: BulletListProps) => {
  if (lines.length === 0) return <p className={emptyClassName}>{emptyText}</p>
  return (
    <ul className={className}>
      {keyedLines(lines).map((line) => (
        <li key={line.key}>{line.text}</li>
      ))}
    </ul>
  )
}

export default BulletList
