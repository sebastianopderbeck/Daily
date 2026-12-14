import { dirname, basename } from 'node:path'
import type { Commit, RepoRef, TimeRange } from '../domain/types'
import type { Runner } from './run'

const WORKTREE_SUFFIX = /\/\.(claude\/)?worktrees\/[^/]+\/?$/
const PROJECT_WORKTREE_SUFFIX = /--(claude-)?worktrees-.*$/
const REMOTE_PATTERN = /github\.com[:/]([^/]+)\/(.+?)(\.git)?\/?$/

export const parseRemote = (url: string): { owner: string; name: string } | null => {
  const match = REMOTE_PATTERN.exec(url.trim())
  return match?.[1] && match[2] ? { owner: match[1], name: match[2] } : null
}

const resolveWithGit = async (run: Runner, gitBin: string, cwd: string): Promise<RepoRef | null> => {
  const paths = await run(gitBin, ['-C', cwd, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'])
  if (paths.code !== 0) return null
  const [toplevel = '', commonDir = ''] = paths.stdout.trim().split('\n')
  const root = dirname(commonDir)
  const remote = await run(gitBin, ['-C', root, 'remote', 'get-url', 'origin'])
  const parsed = remote.code === 0 ? parseRemote(remote.stdout) : null
  return {
    owner: parsed?.owner ?? 'local',
    name: parsed?.name ?? basename(root),
    root,
    isWorktree: toplevel !== root,
  }
}

const fromPath = (cwd: string): RepoRef => ({ owner: 'local', name: basename(cwd.replace(WORKTREE_SUFFIX, '')), root: null, isWorktree: false })

const fromProjectDir = (projectDirName: string): RepoRef => ({
  owner: 'local',
  name: projectDirName.replace(PROJECT_WORKTREE_SUFFIX, '').replace(/^-+/, ''),
  root: null,
  isWorktree: false,
})

export const createRepoResolver = (run: Runner, gitBin: string): ((cwd: string | null, projectDirName: string) => Promise<RepoRef>) => {
  const cache = new Map<string, Promise<RepoRef>>()
  const resolve = async (cwd: string | null, projectDirName: string): Promise<RepoRef> => {
    if (!cwd) return fromProjectDir(projectDirName)
    const direct = await resolveWithGit(run, gitBin, cwd)
    if (direct) return direct
    const mainRepo = WORKTREE_SUFFIX.test(cwd) ? await resolveWithGit(run, gitBin, cwd.replace(WORKTREE_SUFFIX, '')) : null
    return mainRepo ? { ...mainRepo, isWorktree: true } : fromPath(cwd)
  }
  return (cwd, projectDirName) => {
    const key = cwd ?? `project:${projectDirName}`
    const cached = cache.get(key) ?? resolve(cwd, projectDirName)
    cache.set(key, cached)
    return cached
  }
}

const defaultBranchRef = async (run: Runner, gitBin: string, root: string): Promise<string | null> => {
  const head = await run(gitBin, ['-C', root, 'symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD'])
  if (head.code === 0) return head.stdout.trim()
  for (const candidate of ['master', 'main']) {
    const exists = await run(gitBin, ['-C', root, 'rev-parse', '--verify', '--quiet', candidate])
    if (exists.code === 0) return candidate
  }
  return null
}

const existingRef = async (run: Runner, gitBin: string, root: string, branch: string): Promise<string | null> => {
  for (const candidate of [branch, `origin/${branch}`]) {
    const exists = await run(gitBin, ['-C', root, 'rev-parse', '--verify', '--quiet', candidate])
    if (exists.code === 0) return candidate
  }
  return null
}

export const commitsOn = async (run: Runner, gitBin: string, repo: RepoRef, branch: string, range: TimeRange): Promise<Commit[]> => {
  if (!repo.root) return []
  const ref = await existingRef(run, gitBin, repo.root, branch)
  if (!ref) return []
  const email = (await run(gitBin, ['-C', repo.root, 'config', 'user.email'])).stdout.trim()
  const base = await defaultBranchRef(run, gitBin, repo.root)
  const revision = base && base !== branch && !base.endsWith(`/${branch}`) ? `${base}..${ref}` : ref
  const log = await run(gitBin, [
    '-C',
    repo.root,
    'log',
    revision,
    `--since=${range.start.toISOString()}`,
    `--until=${range.end.toISOString()}`,
    ...(email ? [`--author=${email}`] : []),
    '--format=%H%x09%cI%x09%s',
  ])
  if (log.code !== 0) return []
  return log.stdout
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => {
      const [sha = '', date = '', ...subject] = line.split('\t')
      return { sha, at: new Date(date), headline: subject.join('\t') }
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())
}
