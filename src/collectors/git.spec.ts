import { mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dayKeyOf, dayRange } from '../domain/days'
import { commitsOn, createRepoResolver } from './git'
import { nodeRunner } from './run'

const git = async (cwd: string, ...args: string[]): Promise<string> => {
  const result = await nodeRunner('git', ['-C', cwd, ...args])
  if (result.code !== 0) throw new Error(result.stderr)
  return result.stdout.trim()
}

const makeRepo = async (): Promise<string> => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'daily-git-')))
  await git(dir, 'init', '-q', '-b', 'master')
  await git(dir, 'config', 'user.email', 'yo@example.com')
  await git(dir, 'config', 'user.name', 'Yo')
  await git(dir, 'remote', 'add', 'origin', 'git@github.com:acme/web-app.git')
  writeFileSync(join(dir, 'a.txt'), 'a')
  await git(dir, 'add', '.')
  await git(dir, 'commit', '-q', '-m', 'base en master')
  return dir
}

describe('createRepoResolver', () => {
  it('reads owner and name from the origin remote', async () => {
    const dir = await makeRepo()
    const resolve = createRepoResolver(nodeRunner, 'git')
    expect(await resolve(dir, '-x')).toEqual({ owner: 'acme', name: 'web-app', root: dir, isWorktree: false })
  })

  it('resolves a worktree to the main repo', async () => {
    const dir = await makeRepo()
    const worktree = join(dir, '.claude', 'worktrees', 'discount-modals')
    await git(dir, 'worktree', 'add', '-q', '-b', 'feat/discount', worktree)
    const resolve = createRepoResolver(nodeRunner, 'git')
    expect(await resolve(worktree, '-x')).toEqual({ owner: 'acme', name: 'web-app', root: dir, isWorktree: true })
  })

  it('falls back to the main repo when a worktree folder was deleted', async () => {
    const dir = await makeRepo()
    const resolve = createRepoResolver(nodeRunner, 'git')
    expect(await resolve(join(dir, '.claude', 'worktrees', 'borrado'), '-x')).toEqual({ owner: 'acme', name: 'web-app', root: dir, isWorktree: true })
  })

  it('deduces the name from the path when nothing exists', async () => {
    const resolve = createRepoResolver(nodeRunner, 'git')
    expect(await resolve('/no/existe/web-app/.claude/worktrees/discount-modals', '-x')).toEqual({
      owner: 'local',
      name: 'web-app',
      root: null,
      isWorktree: false,
    })
  })

  it('uses the project folder name when the session has no cwd', async () => {
    const resolve = createRepoResolver(nodeRunner, 'git')
    expect((await resolve(null, '-Users-x-WebstormProjects-web-app--claude-worktrees-discount-modals')).name).toBe('Users-x-WebstormProjects-web-app')
  })
})

describe('commitsOn', () => {
  it('lists my commits on the branch for that day, without the base branch', async () => {
    const dir = await makeRepo()
    await git(dir, 'checkout', '-q', '-b', 'feat/x')
    writeFileSync(join(dir, 'b.txt'), 'b')
    await git(dir, 'add', '.')
    await git(dir, 'commit', '-q', '-m', 'feat: cambio en la rama')
    const repo = { owner: 'acme', name: 'web-app', root: dir, isWorktree: false }
    const commits = await commitsOn(nodeRunner, 'git', repo, 'feat/x', dayRange(dayKeyOf(new Date())))
    expect(commits.map((commit) => commit.headline)).toEqual(['feat: cambio en la rama'])
  })

  it('falls back to the remote branch when the local one was deleted', async () => {
    const dir = await makeRepo()
    await git(dir, 'checkout', '-q', '-b', 'fix/y')
    writeFileSync(join(dir, 'c.txt'), 'c')
    await git(dir, 'add', '.')
    await git(dir, 'commit', '-q', '-m', 'fix: arreglo en la rama remota')
    await git(dir, 'update-ref', 'refs/remotes/origin/fix/y', 'HEAD')
    await git(dir, 'checkout', '-q', 'master')
    await git(dir, 'branch', '-q', '-D', 'fix/y')
    const repo = { owner: 'acme', name: 'web-app', root: dir, isWorktree: false }
    const commits = await commitsOn(nodeRunner, 'git', repo, 'fix/y', dayRange(dayKeyOf(new Date())))
    expect(commits.map((commit) => commit.headline)).toEqual(['fix: arreglo en la rama remota'])
  })

  it('returns nothing for a branch that does not exist', async () => {
    const dir = await makeRepo()
    const repo = { owner: 'acme', name: 'web-app', root: dir, isWorktree: false }
    expect(await commitsOn(nodeRunner, 'git', repo, 'feat/no-existe', dayRange(dayKeyOf(new Date())))).toEqual([])
  })
})
