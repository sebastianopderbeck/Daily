import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadConfig } from './config'

const validConfig = {
  workOwners: ['acme'],
  workLabel: 'Acme',
  monday: {
    boards: [{ id: '1', groupTitle: 'Sprint actual', statusColumnId: 'status', assigneeColumnId: 'dev_column', assigneeLabel: 'Ana P' }],
    inProgressLabel: 'En Desarrollo',
  },
}

const homeWith = (config: unknown): string => {
  const home = mkdtempSync(join(tmpdir(), 'daily-config-'))
  writeFileSync(join(home, 'config.json'), JSON.stringify(config))
  return home
}

describe('loadConfig', () => {
  it('reads a valid config and defaults the binaries to their names', async () => {
    const config = await loadConfig(homeWith(validConfig))
    expect(config.workOwners).toEqual(['acme'])
    expect(config.binaries).toEqual({ bun: 'bun', gh: 'gh', git: 'git', claude: 'claude' })
    expect(config.monday.boards[0]?.assigneeLabel).toBe('Ana P')
  })

  it('leaves the assignee label out for a people column', async () => {
    const board = { id: '1', groupTitle: 'Sprint actual', statusColumnId: 'status', assigneeColumnId: 'person' }
    const config = await loadConfig(homeWith({ ...validConfig, monday: { ...validConfig.monday, boards: [board] } }))
    expect(config.monday.boards[0]).toEqual(board)
  })

  it('names the missing field', async () => {
    const { workOwners: _workOwners, ...withoutOwners } = validConfig
    await expect(loadConfig(homeWith(withoutOwners))).rejects.toThrow('workOwners')
  })

  it('names a board field that is missing', async () => {
    await expect(
      loadConfig(homeWith({ ...validConfig, monday: { ...validConfig.monday, boards: [{ id: '1', groupTitle: 'Sprint actual', statusColumnId: 'status' }] } })),
    ).rejects.toThrow('assigneeColumnId')
  })

  it('explains when there is no config file', async () => {
    await expect(loadConfig(mkdtempSync(join(tmpdir(), 'daily-empty-')))).rejects.toThrow('config.json')
  })
})
