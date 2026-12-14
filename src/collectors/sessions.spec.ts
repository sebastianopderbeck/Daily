import { copyFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dayRange } from '../domain/days'
import { readSessionDays } from './sessions'

const fixture = join(__dirname, '../domain/__fixtures__/session.jsonl')

const projectsWithFixture = (): string => {
  const projects = mkdtempSync(join(tmpdir(), 'daily-projects-'))
  mkdirSync(join(projects, '-w-web-app', 's1', 'subagents'), { recursive: true })
  copyFileSync(fixture, join(projects, '-w-web-app', 's1.jsonl'))
  copyFileSync(fixture, join(projects, '-w-web-app', 's1', 'subagents', 'agent-a.jsonl'))
  return projects
}

describe('readSessionDays', () => {
  it('reads the sessions of the day and skips subagents', async () => {
    const files = await readSessionDays(projectsWithFixture(), dayRange('2026-12-10'))
    expect(files).toHaveLength(1)
    expect(files[0]?.projectDir).toBe('-w-web-app')
    expect(files[0]?.session.prompts).toHaveLength(4)
    expect(files[0]?.session.title).toBe('Migración de modales')
  })

  it('returns nothing for a day without activity', async () => {
    expect(await readSessionDays(projectsWithFixture(), dayRange('2026-12-12'))).toEqual([])
  })

  it('returns nothing when the projects folder does not exist', async () => {
    expect(await readSessionDays('/no/existe', dayRange('2026-12-10'))).toEqual([])
  })
})
