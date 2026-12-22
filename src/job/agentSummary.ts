import type { DesktopApp, DesktopAppFailure } from './desktopApp'
import type { InstalledAgents, RemovedAgents } from './launchAgent'

const appSummary = (app: DesktopApp | DesktopAppFailure): string => {
  if ('error' in app) return `no pude crear ${app.appPath}: ${app.error}`
  return `app en ${app.appPath}${app.hasIcon ? '' : ' (sin ícono: no pude generarlo)'}`
}

export const installSummary = ({ plistPath, weekPlistPath, duetPlistPath }: InstalledAgents, app: DesktopApp | DesktopAppFailure | null): string => {
  const weekAgent = weekPlistPath ? ` · agente de la semana en ${weekPlistPath}` : ''
  const duetAgent = duetPlistPath ? ` · agente de Duet en ${duetPlistPath}` : ''
  return `[daily] agente instalado en ${plistPath}${weekAgent}${duetAgent}${app ? ` · ${appSummary(app)}` : ''}`
}

const joined = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names.join(''))

export const uninstallSummary = ({ weekAgent, duetAgent }: RemovedAgents, failure: DesktopAppFailure | null, hasApp = true): string => {
  const agents = ['agente', ...(weekAgent ? ['agente de la semana'] : []), ...(duetAgent ? ['agente de Duet'] : [])]
  const removed = [...agents, ...(hasApp && !failure ? ['app'] : [])]
  const summary = `[daily] ${joined(removed)} ${removed.length > 1 ? 'desinstalados' : 'desinstalado'}`
  return failure ? `${summary} · no pude borrar ${failure.appPath}: ${failure.error}` : summary
}
