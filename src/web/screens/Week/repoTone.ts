import clsx from 'clsx'
import type { RepoTone } from '../../../domain/weekTime'
import tones from './RepoTone.module.css'

export const repoToneClass = (tone: RepoTone): string =>
  clsx({
    [tones.repo1]: tone === 'repo1',
    [tones.repo2]: tone === 'repo2',
    [tones.repo3]: tone === 'repo3',
    [tones.other]: tone === 'other',
  })
