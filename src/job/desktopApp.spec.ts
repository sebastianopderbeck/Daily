import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { recordingRunner } from './__fixtures__/recordingRunner'
import { buildInfoPlist, buildLauncher, installDesktopApp, uninstallDesktopApp } from './desktopApp'

describe('buildInfoPlist', () => {
  it.each([
    ['CFBundleName', 'Daily'],
    ['CFBundleDisplayName', 'Daily'],
    ['CFBundleIdentifier', 'com.sebastianopderbeck.daily.app'],
    ['CFBundlePackageType', 'APPL'],
    ['CFBundleExecutable', 'Daily'],
    ['CFBundleIconFile', 'Daily'],
  ])('sets %s to %s', (key, value) => {
    expect(buildInfoPlist()).toMatch(new RegExp(`<key>${key}</key>\\s*<string>${value.replace(/\./g, '\\.')}</string>`))
  })
})

describe('buildLauncher', () => {
  it('opens the page, or tells you to generate it', () => {
    expect(buildLauncher('/u/.daily/site/index.html')).toBe(`#!/bin/sh
page='/u/.daily/site/index.html'
if [ -f "$page" ]; then
  exec /usr/bin/open "$page"
fi
exec /usr/bin/osascript -e 'display alert "Daily" message "Todavía no hay página: corré bun run daily en el repo de Daily"'
`)
  })

  it('quotes paths with spaces and single quotes', () => {
    expect(buildLauncher("/u/it's here/index.html")).toContain(`page='/u/it'\\''s here/index.html'`)
  })

  it('is valid sh', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'daily-launcher-')), 'Daily')
    writeFileSync(file, buildLauncher("/u/it's here/index.html"))
    expect(spawnSync('/bin/sh', ['-n', file]).status).toBe(0)
  })
})

describe('installDesktopApp', () => {
  const setup = () => {
    const home = mkdtempSync(join(tmpdir(), 'daily-app-home-'))
    const repoDir = mkdtempSync(join(tmpdir(), 'daily-app-repo-'))
    mkdirSync(join(repoDir, 'src', 'web'), { recursive: true })
    writeFileSync(join(repoDir, 'src', 'web', 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect/></svg>')
    const desktopDir = join(mkdtempSync(join(tmpdir(), 'daily-desktop-')), 'Desktop')
    return { home, repoDir, desktopDir }
  }

  it('writes the bundle on the desktop, creating it if needed', async () => {
    const { home, repoDir, desktopDir } = setup()
    const run = recordingRunner()
    const app = await installDesktopApp(run, home, repoDir, desktopDir)
    expect(app).toEqual({ appPath: join(desktopDir, 'Daily.app'), hasIcon: true })
    expect(readFileSync(join(app.appPath, 'Contents', 'Info.plist'), 'utf8')).toBe(buildInfoPlist())
    const launcher = join(app.appPath, 'Contents', 'MacOS', 'Daily')
    expect(readFileSync(launcher, 'utf8')).toBe(buildLauncher(join(home, 'site', 'index.html')))
    expect(statSync(launcher).mode & 0o111).not.toBe(0)
    expect(run.calls.at(-1)?.args).toContain(join(app.appPath, 'Contents', 'Resources', 'Daily.icns'))
  })

  it('replaces a previous bundle', async () => {
    const { home, repoDir, desktopDir } = setup()
    mkdirSync(join(desktopDir, 'Daily.app', 'Contents'), { recursive: true })
    writeFileSync(join(desktopDir, 'Daily.app', 'Contents', 'old.txt'), 'old')
    await installDesktopApp(recordingRunner(), home, repoDir, desktopDir)
    expect(existsSync(join(desktopDir, 'Daily.app', 'Contents', 'old.txt'))).toBe(false)
  })

  it('installs without icon when the icon cannot be built', async () => {
    const { home, repoDir, desktopDir } = setup()
    const app = await installDesktopApp(recordingRunner('/usr/bin/qlmanage'), home, repoDir, desktopDir)
    expect(app).toEqual({ appPath: join(desktopDir, 'Daily.app'), hasIcon: false })
    expect(existsSync(join(app.appPath, 'Contents', 'MacOS', 'Daily'))).toBe(true)
  })

  it('reports the failure instead of throwing when the desktop is not writable', async () => {
    const { home, repoDir, desktopDir } = setup()
    mkdirSync(desktopDir)
    chmodSync(desktopDir, 0o500)
    try {
      const app = await installDesktopApp(recordingRunner(), home, repoDir, desktopDir)
      expect(app).toEqual({ appPath: join(desktopDir, 'Daily.app'), error: expect.stringContaining('EACCES') })
    } finally {
      chmodSync(desktopDir, 0o700)
    }
  })

  it('uninstall reports the failure instead of throwing when the bundle cannot be removed', async () => {
    const { home, repoDir, desktopDir } = setup()
    const { appPath } = await installDesktopApp(recordingRunner(), home, repoDir, desktopDir)
    chmodSync(desktopDir, 0o500)
    try {
      expect(await uninstallDesktopApp(desktopDir)).toEqual({ appPath, error: expect.stringContaining('EACCES') })
    } finally {
      chmodSync(desktopDir, 0o700)
    }
  })

  it('uninstall removes the bundle, and does nothing when there is none', async () => {
    const { home, repoDir, desktopDir } = setup()
    const { appPath } = await installDesktopApp(recordingRunner(), home, repoDir, desktopDir)
    expect(await uninstallDesktopApp(desktopDir)).toBeNull()
    expect(existsSync(appPath)).toBe(false)
    expect(await uninstallDesktopApp(desktopDir)).toBeNull()
  })
})
