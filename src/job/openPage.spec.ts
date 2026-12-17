import type { Runner } from '../collectors/run'
import { recordingRunner } from './__fixtures__/recordingRunner'
import { openPage } from './openPage'

const url = 'file:///home/ana/.daily/site/index.html'

describe('openPage', () => {
  it('uses open on macOS and xdg-open on Linux', async () => {
    const run = recordingRunner()
    await openPage(run, 'mac', url)
    await openPage(run, 'linux', url)
    expect(run.calls).toEqual([
      { cmd: '/usr/bin/open', args: [url] },
      { cmd: 'xdg-open', args: [url] },
    ])
  })

  it('opens the page in Windows from WSL', async () => {
    const opened: { cmd: string; args: string[] }[] = []
    const run: Runner = async (cmd, args) => {
      if (cmd !== 'wslpath') opened.push({ cmd, args })
      const stdout = args[0] === '-u' ? '/mnt/c/Windows/explorer.exe\n' : '\\\\wsl.localhost\\Ubuntu\\home\\ana\\.daily\\site\\index.html\n'
      return { code: 0, stdout, stderr: '' }
    }
    await openPage(run, 'wsl', url)
    expect(opened).toEqual([{ cmd: '/mnt/c/Windows/explorer.exe', args: ['\\\\wsl.localhost\\Ubuntu\\home\\ana\\.daily\\site\\index.html'] }])
  })
})
