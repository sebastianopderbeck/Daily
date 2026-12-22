import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pendingRequest } from '../domain/__fixtures__/builders'
import { EMPTY_PENDING } from '../domain/pendingFileCodec'
import { jobSetup as setup } from './__fixtures__/jobSetup'
import { pendingPath, readPendingFile, writePendingFile } from './site'

describe('pending file', () => {
  it('lives in the data folder', () => {
    expect(pendingPath('/h')).toBe('/h/data/pendientes.json')
  })

  it('reads null when there is no file', async () => {
    const { home } = setup()
    expect(await readPendingFile(home)).toBeNull()
  })

  it('round-trips what it writes', async () => {
    const { home } = setup()
    const file = { ...EMPTY_PENDING, requests: [pendingRequest()] }
    await writePendingFile(home, file)
    expect(await readPendingFile(home)).toEqual(file)
  })

  it('reads an empty file when the content is broken', async () => {
    const { home } = setup()
    mkdirSync(join(home, 'data'), { recursive: true })
    writeFileSync(pendingPath(home), '{"requests": 3}')
    expect(await readPendingFile(home)).toEqual(EMPTY_PENDING)
  })
})
