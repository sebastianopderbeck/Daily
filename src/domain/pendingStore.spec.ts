import { addNewRequests, mergeProposals, refreshPullRequests, settleRequests } from './pendingStore'
import type { ProposedLink } from './pendingStore'
import type { RequestLink } from './types'
import { at, commitsAt, pendingRequest, pr, prTarget, slackRequest } from './__fixtures__/builders'

const proposal = (overrides: Partial<ProposedLink> = {}): ProposedLink => ({
  permalink: slackRequest().permalink,
  certainty: 'seguro',
  question: null,
  target: prTarget(),
  ...overrides,
})

const existingLink = (overrides: Partial<RequestLink> = {}): RequestLink => ({
  id: 'pr:acme/web-app#421',
  certainty: 'dudoso',
  question: null,
  target: prTarget(),
  ...overrides,
})

describe('addNewRequests', () => {
  it('no duplica un permalink conocido y conserva su firstSeen y vínculos', () => {
    const known = pendingRequest({ firstSeen: at('08:00'), links: [existingLink()] })
    const result = addNewRequests([known], [slackRequest({ title: 'otro título' })], at('18:00'))
    expect(result).toEqual([known])
  })

  it('suma los nuevos con firstSeen ahora, sin doneAt y sin vínculos', () => {
    const incoming = slackRequest({ permalink: 'https://acme.slack.com/archives/C1/p2' })
    const [added] = addNewRequests([], [incoming], at('18:00'))
    expect(added).toEqual({ ...incoming, firstSeen: at('18:00'), doneAt: null, links: [] })
  })

  it('no duplica un permalink repetido dentro del mismo lote', () => {
    expect(addNewRequests([], [slackRequest(), slackRequest()], at('18:00'))).toHaveLength(1)
  })
})

describe('mergeProposals', () => {
  it('suma un vínculo nuevo', () => {
    const [result] = mergeProposals([pendingRequest()], [proposal({ question: '¿Es este?' })])
    expect(result?.links).toEqual([{ id: 'pr:acme/web-app#421', certainty: 'seguro', question: '¿Es este?', target: prTarget() }])
  })

  it('pasa un vínculo de dudoso a seguro', () => {
    const [result] = mergeProposals([pendingRequest({ links: [existingLink()] })], [proposal()])
    expect(result?.links[0]?.certainty).toBe('seguro')
  })

  it('nunca baja un vínculo de seguro a dudoso', () => {
    const [result] = mergeProposals([pendingRequest({ links: [existingLink({ certainty: 'seguro' })] })], [proposal({ certainty: 'dudoso' })])
    expect(result?.links[0]?.certainty).toBe('seguro')
  })

  it('nunca borra un vínculo que no vino', () => {
    const [result] = mergeProposals([pendingRequest({ links: [existingLink()] })], [])
    expect(result?.links).toHaveLength(1)
  })

  it('reemplaza el target y conserva la pregunta existente', () => {
    const request = pendingRequest({ links: [existingLink({ question: 'previa' })] })
    const [result] = mergeProposals([request], [proposal({ question: 'nueva', target: prTarget({ state: 'MERGED', mergedAt: at('13:00') }) })])
    expect(result?.links[0]?.target).toMatchObject({ state: 'MERGED' })
    expect(result?.links[0]?.question).toBe('previa')
  })

  it('mezcla dos propuestas del mismo vínculo en un lote', () => {
    const [result] = mergeProposals([pendingRequest()], [proposal({ certainty: 'dudoso', question: 'q' }), proposal()])
    expect(result?.links).toHaveLength(1)
    expect(result?.links[0]).toMatchObject({ certainty: 'seguro', question: 'q' })
  })

  it('ignora propuestas de permalinks desconocidos', () => {
    const [result] = mergeProposals([pendingRequest()], [proposal({ permalink: 'otro' })])
    expect(result?.links).toEqual([])
  })

  it('deja dudoso un PR mergeado antes del pedido y conserva la pregunta', () => {
    const early = prTarget({ state: 'MERGED', mergedAt: at('09:00') })
    const [result] = mergeProposals([pendingRequest({ at: at('10:00') })], [proposal({ question: '¿Era este?', target: early })])
    expect(result?.links[0]).toMatchObject({ certainty: 'dudoso', question: '¿Era este?' })
  })

  it('mantiene seguro un PR con actividad justo en el momento del pedido', () => {
    const same = prTarget({ state: 'MERGED', mergedAt: at('10:00') })
    const [result] = mergeProposals([pendingRequest({ at: at('10:00') })], [proposal({ target: same })])
    expect(result?.links[0]?.certainty).toBe('seguro')
  })

  it('no muta las entradas', () => {
    const request = pendingRequest()
    mergeProposals([request], [proposal()])
    expect(request.links).toEqual([])
  })
})

describe('refreshPullRequests', () => {
  it('actualiza los datos del PR con el commit más nuevo', () => {
    const request = pendingRequest({ links: [existingLink()] })
    const fresh = pr({
      repo: 'acme/web-app',
      number: 421,
      title: 'Nuevo título',
      state: 'MERGED',
      isDraft: true,
      mergedAt: at('15:00'),
      commits: commitsAt(['13:00', '14:30', '14:00']),
    })
    const [result] = refreshPullRequests([request], [fresh])
    expect(result?.links[0]?.target).toMatchObject({
      title: 'Nuevo título',
      state: 'MERGED',
      isDraft: true,
      mergedAt: at('15:00'),
      lastCommitAt: at('14:30'),
    })
  })

  it('conserva lastCommitAt si el PR no trae commits y deja intactos los otros PRs', () => {
    const request = pendingRequest({ links: [existingLink({ target: prTarget({ lastCommitAt: at('11:30') }) })] })
    const [result] = refreshPullRequests([request], [pr({ repo: 'acme/web-app', number: 421 }), pr({ number: 1, title: 'x' })])
    expect(result?.links[0]?.target).toMatchObject({ lastCommitAt: at('11:30'), title: 'Modales que faltaban con la design-kit' })
  })
})

describe('settleRequests', () => {
  const mergedLink = existingLink({ certainty: 'seguro', target: prTarget({ state: 'MERGED', mergedAt: at('13:00') }) })

  it('marca doneAt al que pasa a hecho', () => {
    const [result] = settleRequests([pendingRequest({ links: [mergedLink] })], at('18:00'))
    expect(result?.doneAt).toEqual(at('18:00'))
  })

  it('conserva doneAt de uno que sigue hecho', () => {
    const [result] = settleRequests([pendingRequest({ links: [mergedLink], doneAt: at('15:00') })], at('18:00'))
    expect(result?.doneAt).toEqual(at('15:00'))
  })

  it('vuelve doneAt a null al que deja de estar hecho', () => {
    const [result] = settleRequests([pendingRequest({ doneAt: at('15:00') })], at('18:00'))
    expect(result?.doneAt).toBeNull()
  })

  it('saca un hecho de hace más de 7 días', () => {
    const old = pendingRequest({ links: [mergedLink], doneAt: at('10:00', '2026-12-01') })
    expect(settleRequests([old], at('18:00', '2026-12-10'))).toEqual([])
  })

  it('saca uno sin terminar de hace más de 30 días', () => {
    const old = pendingRequest({ at: at('10:00', '2026-11-01') })
    expect(settleRequests([old], at('18:00', '2026-12-10'))).toEqual([])
  })

  it('conserva uno reciente sin terminar', () => {
    expect(settleRequests([pendingRequest()], at('18:00'))).toHaveLength(1)
  })
})
