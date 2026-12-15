import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Runner } from '../collectors/run'

const CANVAS_SIZE = 1024
const ICONSET_BASE_SIZES = [16, 32, 128, 256, 512]

const QLMANAGE = '/usr/bin/qlmanage'
const SIPS = '/usr/bin/sips'
const ICONUTIL = '/usr/bin/iconutil'

export const ICONSET: { file: string; size: number }[] = ICONSET_BASE_SIZES.flatMap((size) => [
  { file: `icon_${size}x${size}.png`, size },
  { file: `icon_${size}x${size}@2x.png`, size: size * 2 },
])

const runSteps = async (run: Runner, steps: [string, string[]][]): Promise<boolean> => {
  for (const [cmd, args] of steps) {
    const { code } = await run(cmd, args)
    if (code !== 0) return false
  }
  return true
}

export const buildIcon = async (run: Runner, faviconPath: string, icnsPath: string): Promise<boolean> => {
  const workDir = await mkdtemp(join(tmpdir(), 'daily-icon-'))
  try {
    const svgPath = join(workDir, 'Daily.svg')
    const pngPath = `${svgPath}.png`
    const iconsetDir = join(workDir, 'Daily.iconset')
    const copied = await copyFile(faviconPath, svgPath).then(
      () => true,
      () => false,
    )
    if (!copied) return false
    await mkdir(iconsetDir)
    return await runSteps(run, [
      [QLMANAGE, ['-t', '-s', String(CANVAS_SIZE), '-o', workDir, svgPath]],
      ...ICONSET.map(({ file, size }): [string, string[]] => [SIPS, ['-z', String(size), String(size), pngPath, '--out', join(iconsetDir, file)]]),
      [ICONUTIL, ['-c', 'icns', '-o', icnsPath, iconsetDir]],
    ])
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}
