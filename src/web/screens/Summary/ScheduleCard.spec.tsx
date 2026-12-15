import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_SCHEDULE } from '../../../domain/schedule'
import ScheduleCard from './ScheduleCard'

const renderCard = () => render(<ScheduleCard schedule={DEFAULT_SCHEDULE} repoDir="/Users/x/Daily" />)

describe('ScheduleCard', () => {
  it('shows the current schedule', () => {
    renderCard()
    expect(screen.getByLabelText('Hora del lunes')).toHaveValue('11:00')
    expect(screen.getByText('Pegalo en la terminal: guarda el horario y reprograma el agente.')).toBeInTheDocument()
  })

  it('copies the command for the edited schedule', async () => {
    const user = userEvent.setup()
    renderCard()
    fireEvent.change(screen.getByLabelText('Hora del lunes'), { target: { value: '09:30' } })
    await user.click(screen.getByLabelText('Sin daily el viernes'))
    expect(screen.getByLabelText('Hora del viernes')).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Copiar comando' }))
    expect(await navigator.clipboard.readText()).toBe('cd "/Users/x/Daily" && bun run daily schedule lun=09:30 mar=11:00 mie=11:00 jue=11:00 vie=no')
  })

  it('does not copy a schedule without dailies', async () => {
    const user = userEvent.setup()
    renderCard()
    for (const name of ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']) await user.click(screen.getByLabelText(`Sin daily el ${name}`))
    expect(screen.getByRole('button', { name: 'Copiar comando' })).toBeDisabled()
    expect(screen.getByText('Elegí al menos un día con daily')).toBeInTheDocument()
  })

  it('explains an invalid time', () => {
    renderCard()
    fireEvent.change(screen.getByLabelText('Hora del martes'), { target: { value: '00:00' } })
    expect(screen.getByText('El horario del martes no es válido (HH:MM, desde 00:05)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar comando' })).toBeDisabled()
  })
})
