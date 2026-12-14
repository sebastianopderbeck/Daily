import { homedir } from 'node:os'
import { join } from 'node:path'

export const dailyHome = (): string => process.env.DAILY_HOME ?? join(homedir(), '.daily')

export const claudeProjectsDir = (): string => join(homedir(), '.claude', 'projects')
