import type { Commit } from './types'
import { COMMIT_GROUP_GAP_MS } from './thresholds'

export const groupCommits = (commits: Commit[]): Commit[][] =>
  [...commits]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .reduce<Commit[][]>((groups, commit) => {
      const current = groups.at(-1)
      const previous = current?.at(-1)
      if (current && previous && commit.at.getTime() - previous.at.getTime() < COMMIT_GROUP_GAP_MS) {
        current.push(commit)
        return groups
      }
      return [...groups, [commit]]
    }, [])
