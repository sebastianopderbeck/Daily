import { release } from 'node:os'

export type Platform = 'mac' | 'wsl' | 'linux'

export const platformOf = (os: string, kernelRelease: string): Platform => {
  if (os !== 'linux') return 'mac'
  return /microsoft/i.test(kernelRelease) ? 'wsl' : 'linux'
}

export const currentPlatform = (): Platform => platformOf(process.platform, release())
