import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_SCHEDULE } from '../domain/schedule'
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

  it('defaults weekClose to 18:00', async () => {
    expect((await loadConfig(homeWith(validConfig))).weekClose).toBe('18:00')
  })

  it('keeps a null weekClose', async () => {
    expect((await loadConfig(homeWith({ ...validConfig, weekClose: null }))).weekClose).toBeNull()
  })

  it('reads a valid weekClose', async () => {
    expect((await loadConfig(homeWith({ ...validConfig, weekClose: '17:30' }))).weekClose).toBe('17:30')
  })

  it('rejects an invalid weekClose', async () => {
    await expect(loadConfig(homeWith({ ...validConfig, weekClose: '25:00' }))).rejects.toThrow('config.json: falta o es inválido "weekClose"')
  })

  it('defaults the schedule to 11:00 every weekday', async () => {
    expect((await loadConfig(homeWith(validConfig))).schedule).toEqual(DEFAULT_SCHEDULE)
  })

  it('reads a schedule with a day off', async () => {
    const schedule = { ...DEFAULT_SCHEDULE, lun: '09:30', vie: null }
    expect((await loadConfig(homeWith({ ...validConfig, schedule }))).schedule).toEqual(schedule)
  })

  it('names an invalid schedule day', async () => {
    await expect(loadConfig(homeWith({ ...validConfig, schedule: { ...DEFAULT_SCHEDULE, mie: '25:00' } }))).rejects.toThrow(
      'config.json: falta o es inválido "schedule.mie"',
    )
  })

  it('rejects a schedule without dailies', async () => {
    const schedule = { lun: null, mar: null, mie: null, jue: null, vie: null }
    await expect(loadConfig(homeWith({ ...validConfig, schedule }))).rejects.toThrow('config.json: Elegí al menos un día con daily')
  })

  it('defaults slack to null', async () => {
    expect((await loadConfig(homeWith(validConfig))).slack).toBeNull()
  })

  it('reads the slack channels without the leading hash', async () => {
    const config = await loadConfig(homeWith({ ...validConfig, slack: { channels: ['soporte-web', '#producto'] } }))
    expect(config.slack).toEqual({ channels: ['soporte-web', 'producto'] })
  })

  it('accepts slack without channels', async () => {
    expect((await loadConfig(homeWith({ ...validConfig, slack: { channels: [] } }))).slack).toEqual({ channels: [] })
  })

  it.each([['x'], [['']]])('rejects invalid slack channels %j', async (channels) => {
    await expect(loadConfig(homeWith({ ...validConfig, slack: { channels } }))).rejects.toThrow('config.json: falta o es inválido "slack.channels"')
  })

  it('defaults duet to null and reads its folder', async () => {
    expect((await loadConfig(homeWith(validConfig))).duet).toBeNull()
    expect((await loadConfig(homeWith({ ...validConfig, duet: { folderId: '1AbC_d-9' } }))).duet).toEqual({ folderId: '1AbC_d-9' })
  })

  it.each([[{}], [{ folderId: '' }], [{ folderId: "x' or title contains 'a" }], ['1AbC']])('rejects an invalid duet %j', async (duet) => {
    await expect(loadConfig(homeWith({ ...validConfig, duet }))).rejects.toThrow('config.json: falta o es inválido "duet.folderId"')
  })

  it('explains when there is no config file', async () => {
    await expect(loadConfig(mkdtempSync(join(tmpdir(), 'daily-empty-')))).rejects.toThrow('config.json')
  })
})
