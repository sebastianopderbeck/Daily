import { existsSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Runner } from '../collectors/run'
import { recordingRunner } from './__fixtures__/recordingRunner'
import { ICONSET, buildIcon } from './appIcon'

const faviconPath = fileURLToPath(new URL('../web/favicon.svg', import.meta.url))
const favicon = readFileSync(faviconPath, 'utf8')

describe('ICONSET', () => {
  it('has the ten sizes iconutil expects', () => {
    expect(ICONSET).toHaveLength(10)
    expect(ICONSET).toContainEqual({ file: 'icon_16x16.png', size: 16 })
    expect(ICONSET).toContainEqual({ file: 'icon_512x512@2x.png', size: 1024 })
    ICONSET.filter(({ file }) => file.includes('@2x')).forEach(({ file, size }) => {
      expect(ICONSET).toContainEqual({ file: file.replace('@2x', ''), size: size / 2 })
    })
  })
})

describe('buildIcon', () => {
  it('renders the favicon at 1024, scales every size and packs the icns', async () => {
    const run = recordingRunner()
    expect(await buildIcon(run, faviconPath, '/out/Daily.icns')).toBe(true)
    expect(run.calls.map(({ cmd }) => cmd)).toEqual(['/usr/bin/qlmanage', ...ICONSET.map(() => '/usr/bin/sips'), '/usr/bin/iconutil'])
    expect(run.calls[0]?.args.slice(0, 3)).toEqual(['-t', '-s', '1024'])
    expect(run.calls.at(-1)?.args.slice(0, 4)).toEqual(['-c', 'icns', '-o', '/out/Daily.icns'])
  })

  it('renders the favicon as is, without margin, so macOS masks it like any other icon', async () => {
    let rendered = ''
    const run: Runner = async (cmd, args) => {
      if (cmd === '/usr/bin/qlmanage') rendered = readFileSync(args.at(-1) ?? '', 'utf8')
      return { code: 0, stdout: '', stderr: '' }
    }
    await buildIcon(run, faviconPath, '/out/Daily.icns')
    expect(rendered).toBe(favicon)
  })

  it('stops at the first failing step', async () => {
    const run = recordingRunner('/usr/bin/qlmanage')
    expect(await buildIcon(run, faviconPath, '/out/Daily.icns')).toBe(false)
    expect(run.calls).toHaveLength(1)
  })

  it('reports false without running anything when the favicon is missing', async () => {
    const run = recordingRunner()
    expect(await buildIcon(run, '/nope/favicon.svg', '/out/Daily.icns')).toBe(false)
    expect(run.calls).toEqual([])
  })

  it('removes its temporary folder', async () => {
    const run = recordingRunner()
    await buildIcon(run, faviconPath, '/out/Daily.icns')
    expect(existsSync(dirname(run.calls[0]?.args.at(-1) ?? ''))).toBe(false)
  })
})
