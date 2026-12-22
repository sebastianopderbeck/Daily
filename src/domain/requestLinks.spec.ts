import { activityOf, latestCommitAt, linkIdOf, linkLabel, movesStatus, prStateLabel, shortSha } from './requestLinks'
import type { LinkTarget } from './types'
import { at, commitsAt, pr, prTarget } from './__fixtures__/builders'

const tema: LinkTarget = {
  kind: 'tema',
  day: '2026-12-18',
  topicId: 'acme-web-app--feat-x',
  repo: 'acme/web-app',
  branch: 'feat/x',
  name: 'Filtro',
  start: at('15:00', '2026-12-18'),
  end: at('16:40', '2026-12-18'),
}
const commit: LinkTarget = { kind: 'commit', sha: '7c9e1b0aaaa', repo: 'acme/web-app', branch: null, headline: 'fix', at: at('16:00') }
const monday: LinkTarget = { kind: 'monday', itemId: '99', name: 'Filtro por fecha', status: 'En Desarrollo', url: 'https://x.monday.com/1' }

describe('linkIdOf', () => {
  it('arma el id de cada tipo de objetivo', () => {
    expect(linkIdOf(tema)).toBe('tema:2026-12-18:acme-web-app--feat-x')
    expect(linkIdOf(commit)).toBe('commit:7c9e1b0aaaa')
    expect(linkIdOf(prTarget())).toBe('pr:acme/web-app#421')
    expect(linkIdOf(monday)).toBe('monday:99')
  })
})

describe('activityOf', () => {
  it('usa el fin del tema y el horario del commit', () => {
    expect(activityOf(tema)).toEqual(at('16:40', '2026-12-18'))
    expect(activityOf(commit)).toEqual(at('16:00'))
  })

  it('usa para un PR mergedAt, luego lastCommitAt y luego createdAt', () => {
    expect(activityOf(prTarget({ lastCommitAt: at('14:00'), mergedAt: at('15:00') }))).toEqual(at('15:00'))
    expect(activityOf(prTarget({ lastCommitAt: at('14:00') }))).toEqual(at('14:00'))
    expect(activityOf(prTarget())).toEqual(at('12:00'))
  })

  it('no tiene actividad en Monday', () => {
    expect(activityOf(monday)).toBeNull()
  })
})

describe('movesStatus', () => {
  it('no mueve el estado Monday ni un PR cerrado', () => {
    expect(movesStatus(monday)).toBe(false)
    expect(movesStatus(prTarget({ state: 'CLOSED' }))).toBe(false)
    expect(movesStatus(prTarget())).toBe(true)
    expect(movesStatus(tema)).toBe(true)
    expect(movesStatus(commit)).toBe(true)
  })
})

describe('linkLabel', () => {
  it('describe cada tipo de objetivo', () => {
    expect(linkLabel(prTarget())).toBe('#421')
    expect(linkLabel(tema)).toBe('la sesión del Vie 18 15:00–16:40')
    expect(linkLabel(commit)).toBe('el commit 7c9e1b0')
    expect(linkLabel(monday)).toBe('Filtro por fecha')
  })
})

describe('prStateLabel', () => {
  it('nombra el estado de un PR', () => {
    expect(prStateLabel(prTarget({ state: 'MERGED' }))).toBe('mergeado')
    expect(prStateLabel(prTarget({ state: 'CLOSED' }))).toBe('cerrado')
    expect(prStateLabel(prTarget({ isDraft: true }))).toBe('borrador')
    expect(prStateLabel(prTarget())).toBe('abierto')
  })
})

describe('latestCommitAt', () => {
  it('toma el commit más nuevo del PR', () => {
    expect(latestCommitAt(pr({ commits: commitsAt(['12:00', '15:00', '13:00']) }))).toEqual(at('15:00'))
  })

  it('es null sin commits', () => {
    expect(latestCommitAt(pr({ commits: [] }))).toBeNull()
  })
})

describe('shortSha', () => {
  it('corta el sha a siete caracteres', () => {
    expect(shortSha('7c9e1b0aaaa')).toBe('7c9e1b0')
  })
})
