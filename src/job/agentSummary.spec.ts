import { installSummary, uninstallSummary } from './agentSummary'

const app = { appPath: '/u/Desktop/Daily.app', hasIcon: true }

describe('installSummary', () => {
  it('names both agents and the app', () => {
    expect(installSummary({ plistPath: '/a/daily.plist', weekPlistPath: '/a/daily-semana.plist', duetPlistPath: null }, app)).toBe(
      '[daily] agente instalado en /a/daily.plist · agente de la semana en /a/daily-semana.plist · app en /u/Desktop/Daily.app',
    )
  })

  it('names the Duet agent when it is installed', () => {
    expect(installSummary({ plistPath: '/a/daily.timer', weekPlistPath: null, duetPlistPath: '/a/daily-duet.timer' }, null)).toBe(
      '[daily] agente instalado en /a/daily.timer · agente de Duet en /a/daily-duet.timer',
    )
  })

  it('leaves the Friday agent out when it is not installed', () => {
    expect(installSummary({ plistPath: '/a/daily.plist', weekPlistPath: null, duetPlistPath: null }, app)).toBe(
      '[daily] agente instalado en /a/daily.plist · app en /u/Desktop/Daily.app',
    )
  })

  it('says when the app has no icon', () => {
    expect(installSummary({ plistPath: '/a/daily.plist', weekPlistPath: null, duetPlistPath: null }, { ...app, hasIcon: false })).toBe(
      '[daily] agente instalado en /a/daily.plist · app en /u/Desktop/Daily.app (sin ícono: no pude generarlo)',
    )
  })

  it('says when the app could not be created', () => {
    expect(
      installSummary(
        { plistPath: '/a/daily.plist', weekPlistPath: '/a/daily-semana.plist', duetPlistPath: null },
        { appPath: '/u/Desktop/Daily.app', error: 'EACCES' },
      ),
    ).toBe('[daily] agente instalado en /a/daily.plist · agente de la semana en /a/daily-semana.plist · no pude crear /u/Desktop/Daily.app: EACCES')
  })

  it('leaves the app out where there is none', () => {
    expect(installSummary({ plistPath: '/a/daily.timer', weekPlistPath: null, duetPlistPath: null }, null)).toBe('[daily] agente instalado en /a/daily.timer')
  })
})

describe('uninstallSummary', () => {
  it('names the Friday agent when it was removed', () => {
    expect(uninstallSummary({ weekAgent: true, duetAgent: false }, null)).toBe('[daily] agente, agente de la semana y app desinstalados')
  })

  it('names the Duet agent when it was removed', () => {
    expect(uninstallSummary({ weekAgent: true, duetAgent: true }, null)).toBe('[daily] agente, agente de la semana, agente de Duet y app desinstalados')
    expect(uninstallSummary({ weekAgent: false, duetAgent: true }, null, false)).toBe('[daily] agente y agente de Duet desinstalados')
  })

  it('names only the daily agent when there was no Friday agent', () => {
    expect(uninstallSummary({ weekAgent: false, duetAgent: false }, null)).toBe('[daily] agente y app desinstalados')
  })

  it('says when the app could not be removed', () => {
    expect(uninstallSummary({ weekAgent: true, duetAgent: false }, { appPath: '/u/Desktop/Daily.app', error: 'EPERM' })).toBe(
      '[daily] agente y agente de la semana desinstalados · no pude borrar /u/Desktop/Daily.app: EPERM',
    )
    expect(uninstallSummary({ weekAgent: false, duetAgent: false }, { appPath: '/u/Desktop/Daily.app', error: 'EPERM' })).toBe(
      '[daily] agente desinstalado · no pude borrar /u/Desktop/Daily.app: EPERM',
    )
  })
  it('leaves the app out where there is none', () => {
    expect(uninstallSummary({ weekAgent: true, duetAgent: false }, null, false)).toBe('[daily] agente y agente de la semana desinstalados')
    expect(uninstallSummary({ weekAgent: false, duetAgent: false }, null, false)).toBe('[daily] agente desinstalado')
  })
})
