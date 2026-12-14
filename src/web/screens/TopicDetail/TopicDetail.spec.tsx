import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { commitsAt, sampleDayFile, sampleWindowFile, topic } from '../../../domain/__fixtures__/builders'
import TopicDetail from './TopicDetail'

const file = sampleDayFile({
  topics: [
    topic({ start: '16:02', end: '17:25', id: 't1', name: 'Modales a la design-kit', sessionIds: ['s1'], commits: commitsAt(['16:51', '16:53', '17:09']) }),
  ],
  topicSummaries: { t1: 'Pasé los modales a la design-kit.' },
})

describe('TopicDetail', () => {
  it('copies the command to resume the session', async () => {
    const user = userEvent.setup()
    render(<TopicDetail file={file} topicId="t1" />)
    await user.click(screen.getByRole('button', { name: 'Copiar comando' }))
    expect(await navigator.clipboard.readText()).toBe('claude --resume s1')
  })

  it('groups the commits', () => {
    render(<TopicDetail file={file} topicId="t1" />)
    expect(screen.getByText('2 commits')).toBeInTheDocument()
    expect(screen.getByText('1 commit')).toBeInTheDocument()
  })

  it('shows the summary for the daily and the Monday state', () => {
    render(<TopicDetail file={file} topicId="t1" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Modales a la design-kit' })).toBeInTheDocument()
    expect(screen.getByText('Pasé los modales a la design-kit.')).toBeInTheDocument()
  })

  it('explains a missing topic', () => {
    render(<TopicDetail file={file} topicId="nada" />)
    expect(screen.getByText('No encontré ese tema en este día')).toBeInTheDocument()
  })

  it('links back to the day summary', () => {
    render(<TopicDetail file={file} topicId="t1" />)
    expect(screen.getByRole('link', { name: 'Resumen del jueves 10' })).toHaveAttribute('href', '#/2026-12-10')
  })

  it('links back to the window summary', () => {
    render(<TopicDetail file={sampleWindowFile()} topicId="acme-web-app--feat-x" />)
    expect(screen.getByRole('link', { name: 'Resumen de la daily del lunes 14' })).toHaveAttribute('href', '#/ventana/2026-12-14')
    expect(screen.getByText('Vie 11 dic · 16:02–17:25')).toBeInTheDocument()
  })
})
