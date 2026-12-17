import { fileURLToPath } from 'node:url'
import type { Platform } from '../collectors/platform'
import type { Runner } from '../collectors/run'

const WINDOWS_EXPLORER = 'C:\\Windows\\explorer.exe'

const wslPath = async (run: Runner, flag: '-u' | '-w', path: string): Promise<string> => (await run('wslpath', [flag, path])).stdout.trim()

const openInWindows = async (run: Runner, url: string): Promise<void> => {
  const [explorer, page] = await Promise.all([wslPath(run, '-u', WINDOWS_EXPLORER), wslPath(run, '-w', fileURLToPath(url))])
  await run(explorer, [page])
}

export const openPage = async (run: Runner, platform: Platform, url: string): Promise<void> => {
  if (platform === 'wsl') return openInWindows(run, url)
  await run(platform === 'mac' ? '/usr/bin/open' : 'xdg-open', [url])
}
