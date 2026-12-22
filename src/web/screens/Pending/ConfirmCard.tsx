import type { PendingQuestion } from '../../../domain/pendingAnswers'
import { CONFIRM_TITLE } from '../../../domain/pendingLabels'
import Card from '../../components/Card/Card'
import type { PendingAction } from '../../hooks/usePendingAnswerFlow'
import styles from './ConfirmCard.module.css'

interface ConfirmCardProps {
  questions: PendingQuestion[]
  titleId: string
  onAnswer: PendingAction
}

interface QuestionProps {
  question: PendingQuestion
  onAnswer: PendingAction
}

const Question = ({ question: { key, permalink, text, detail, options }, onAnswer }: QuestionProps) => (
  <li className={styles.question} data-pregunta={key}>
    <p className={styles.text}>{text}</p>
    <p className={styles.detail}>{detail}</p>
    <div className={styles.options}>
      {options.map(({ label, value }) => (
        <button key={value} type="button" className={styles.option} onClick={() => onAnswer(permalink, key, value)}>
          {label}
        </button>
      ))}
    </div>
  </li>
)

const ConfirmCard = ({ questions, titleId, onAnswer }: ConfirmCardProps) => {
  if (questions.length === 0) return null
  return (
    <Card title={CONFIRM_TITLE} description="Cruces en los que no estoy seguro." focusableTitleId={titleId}>
      <ul className={styles.questions}>
        {questions.map((question) => (
          <Question key={question.key} question={question} onAnswer={onAnswer} />
        ))}
      </ul>
    </Card>
  )
}

export default ConfirmCard
