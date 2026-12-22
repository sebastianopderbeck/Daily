import { plural } from './daySummary'

const MINUTE_MS = 60_000

export const PARTIAL_READ_MESSAGE = 'Slack falló en parte de la lectura'

export const slackTimeoutMessage = (timeoutMs: number): string => `Slack tardó más de ${plural(Math.round(timeoutMs / MINUTE_MS), 'minuto', 'minutos')}`

export const withoutBinaryPath = (message: string, binary: string): string => message.replaceAll(binary, 'claude')
