import type { DesktopApp, DesktopAppFailure } from './desktopApp'
import type { InstalledAgents, RemovedAgents } from './launchAgent'

const appSummary = (app: DesktopApp | DesktopAppFailure): string => {
  if ('error' in app) return `no pude crear ${app.appPath}: ${app.error}`
  return `app en ${app.appPath}${app.hasIcon ? '' : ' (sin ícono: no pude generarlo)'}`
}

export const installSummary = ({ plistPath, weekPlistPath }: InstalledAgents, app: DesktopApp | DesktopAppFailure | null): string => {
  const weekAgent = weekPlistPath ? ` · agente de la semana en ${weekPlistPath}` : ''
  return `[daily] agente instalado en ${plistPath}${weekAgent}${app ? ` · ${appSummary(app)}` : ''}`
}

export const uninstallSummary = ({ weekAgent }: RemovedAgents, failure: DesktopAppFailure | null, hasApp = true): string => {
  if (failure) {
    const agents = weekAgent ? 'agente y agente de la semana desinstalados' : 'agente desinstalado'
    return `[daily] ${agents} · no pude borrar ${failure.appPath}: ${failure.error}`
  }
  if (!hasApp) return weekAgent ? '[daily] agente y agente de la semana desinstalados' : '[daily] agente desinstalado'
  return weekAgent ? '[daily] agente, agente de la semana y app desinstalados' : '[daily] agente y app desinstalados'
}
