import { asLinkAnswer, isCounted, pendingStatusOf } from './pendingStatus'
import type { Certainty, LinkTarget, PendingRequest, RequestLink } from './types'
import { at, pendingRequest, prTarget } from './__fixtures__/builders'

const link = (target: LinkTarget, certainty: Certainty = 'seguro'): RequestLink => ({ id: 'x', certainty, question: null, target })
const withLinks = (...links: RequestLink[]): PendingRequest => pendingRequest({ links })
const merged = prTarget({ state: 'MERGED', mergedAt: at('13:00') })

describe('asLinkAnswer', () => {
  it('deja pasar solo sí o no', () => {
    expect(asLinkAnswer('si')).toBe('si')
    expect(asLinkAnswer('no')).toBe('no')
    expect(asLinkAnswer('hecho')).toBeNull()
    expect(asLinkAnswer(undefined)).toBeNull()
  })
})

describe('isCounted', () => {
  it('cuenta lo seguro salvo que digan que no, y lo dudoso solo si dicen que sí', () => {
    expect(isCounted(link(merged), null)).toBe(true)
    expect(isCounted(link(merged), 'no')).toBe(false)
    expect(isCounted(link(merged, 'dudoso'), null)).toBe(false)
    expect(isCounted(link(merged, 'dudoso'), 'si')).toBe(true)
  })
})

describe('pendingStatusOf', () => {
  it('es hecho con un PR mergeado seguro', () => {
    expect(pendingStatusOf(withLinks(link(merged)))).toBe('hecho')
  })

  it('deja un PR mergeado dudoso sin empezar hasta que digan que sí', () => {
    const request = withLinks(link(merged, 'dudoso'))
    expect(pendingStatusOf(request)).toBe('sin-empezar')
    expect(pendingStatusOf(request, () => 'si')).toBe('hecho')
  })

  it('ignora un PR abierto al que dijeron que no', () => {
    expect(pendingStatusOf(withLinks(link(prTarget())), () => 'no')).toBe('sin-empezar')
  })

  it('está en curso con un tema, un commit o un PR abierto', () => {
    const tema: LinkTarget = { kind: 'tema', day: '2026-12-10', topicId: 't', repo: 'a/b', branch: null, name: 'T', start: at('10:00'), end: at('11:00') }
    expect(pendingStatusOf(withLinks(link(tema)))).toBe('en-curso')
    expect(pendingStatusOf(withLinks(link(prTarget())))).toBe('en-curso')
  })

  it('no se mueve con solo Monday ni con un PR cerrado', () => {
    const monday: LinkTarget = { kind: 'monday', itemId: '1', name: 'N', status: 'S', url: 'u' }
    expect(pendingStatusOf(withLinks(link(monday)))).toBe('sin-empezar')
    expect(pendingStatusOf(withLinks(link(prTarget({ state: 'CLOSED' }))))).toBe('sin-empezar')
  })
})
