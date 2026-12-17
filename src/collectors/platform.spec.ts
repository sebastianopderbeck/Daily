import { platformOf } from './platform'

describe('platformOf', () => {
  it('tells macOS, WSL and Linux apart', () => {
    expect(platformOf('darwin', '25.1.0')).toBe('mac')
    expect(platformOf('linux', '6.18.33.1-microsoft-standard-WSL2')).toBe('wsl')
    expect(platformOf('linux', '4.4.0-19041-Microsoft')).toBe('wsl')
    expect(platformOf('linux', '6.8.0-45-generic')).toBe('linux')
  })
})
