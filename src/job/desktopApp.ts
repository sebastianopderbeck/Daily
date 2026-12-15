import { chmod, mkdir, rm, utimes, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Runner } from '../collectors/run'
import { buildIcon } from './appIcon'
import { siteDir } from './site'

const APP_NAME = 'Daily'
const APP_BUNDLE_ID = 'com.sebastianopderbeck.daily.app'
const LAUNCHER_MODE = 0o755
const MISSING_PAGE_MESSAGE = 'Todavía no hay página: corré bun run daily en el repo de Daily'

export interface DesktopApp {
  appPath: string
  hasIcon: boolean
}

export interface DesktopAppFailure {
  appPath: string
  error: string
}

export const defaultDesktopDir = (): string => join(homedir(), 'Desktop')

const appPathIn = (desktopDir: string): string => join(desktopDir, `${APP_NAME}.app`)

const failureAt = (appPath: string, error: unknown): DesktopAppFailure => ({
  appPath,
  error: error instanceof Error ? error.message : String(error),
})

const shellQuote = (value: string): string => `'${value.replace(/'/g, `'\\''`)}'`

export const buildInfoPlist = (): string => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleDisplayName</key>
  <string>${APP_NAME}</string>
  <key>CFBundleIdentifier</key>
  <string>${APP_BUNDLE_ID}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>${APP_NAME}</string>
  <key>CFBundleIconFile</key>
  <string>${APP_NAME}</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
</dict>
</plist>
`

export const buildLauncher = (pagePath: string): string => `#!/bin/sh
page=${shellQuote(pagePath)}
if [ -f "$page" ]; then
  exec /usr/bin/open "$page"
fi
exec /usr/bin/osascript -e 'display alert "${APP_NAME}" message "${MISSING_PAGE_MESSAGE}"'
`

const writeBundle = async (run: Runner, home: string, repoDir: string, appPath: string): Promise<DesktopApp> => {
  const contentsDir = join(appPath, 'Contents')
  const launcherPath = join(contentsDir, 'MacOS', APP_NAME)
  await rm(appPath, { recursive: true, force: true })
  await mkdir(join(contentsDir, 'MacOS'), { recursive: true })
  await mkdir(join(contentsDir, 'Resources'), { recursive: true })
  await writeFile(join(contentsDir, 'Info.plist'), buildInfoPlist())
  await writeFile(launcherPath, buildLauncher(join(siteDir(home), 'index.html')))
  await chmod(launcherPath, LAUNCHER_MODE)
  const hasIcon = await buildIcon(run, join(repoDir, 'src', 'web', 'favicon.svg'), join(contentsDir, 'Resources', `${APP_NAME}.icns`))
  const now = new Date()
  await utimes(appPath, now, now)
  return { appPath, hasIcon }
}

export const installDesktopApp = async (
  run: Runner,
  home: string,
  repoDir: string,
  desktopDir: string = defaultDesktopDir(),
): Promise<DesktopApp | DesktopAppFailure> => {
  const appPath = appPathIn(desktopDir)
  return writeBundle(run, home, repoDir, appPath).catch((error: unknown) => failureAt(appPath, error))
}

export const uninstallDesktopApp = async (desktopDir: string = defaultDesktopDir()): Promise<DesktopAppFailure | null> => {
  const appPath = appPathIn(desktopDir)
  return rm(appPath, { recursive: true, force: true }).then(
    () => null,
    (error: unknown) => failureAt(appPath, error),
  )
}
