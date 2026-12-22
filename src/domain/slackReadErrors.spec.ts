import { PARTIAL_READ_MESSAGE, slackTimeoutMessage, withoutBinaryPath } from './slackReadErrors'

describe('slackTimeoutMessage', () => {
  it('dice cuántos minutos esperó', () => {
    expect(slackTimeoutMessage(3 * 60_000)).toBe('Slack tardó más de 3 minutos')
    expect(slackTimeoutMessage(60_000)).toBe('Slack tardó más de 1 minuto')
  })
})

describe('PARTIAL_READ_MESSAGE', () => {
  it('avisa que una parte de la lectura falló', () => {
    expect(PARTIAL_READ_MESSAGE).toBe('Slack falló en parte de la lectura')
  })
})

describe('withoutBinaryPath', () => {
  it('cambia la ruta del binario por su nombre', () => {
    expect(withoutBinaryPath('spawn /opt/bin/claude ENOENT', '/opt/bin/claude')).toBe('spawn claude ENOENT')
  })

  it('deja el mensaje igual si no nombra el binario', () => {
    expect(withoutBinaryPath('se cortó la red', '/opt/bin/claude')).toBe('se cortó la red')
  })
})
