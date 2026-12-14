import { mondayVariant, prStateLabel, prVariant } from './statusVariant'
import { pr } from './__fixtures__/builders'

describe('prVariant', () => {
  it('maps pull request states to chip variants', () => {
    expect(prVariant(pr({ isDraft: true }))).toBe('neutral')
    expect(prVariant(pr({ state: 'MERGED' }))).toBe('merged')
    expect(prVariant(pr({ reviewDecision: 'APPROVED' }))).toBe('done')
    expect(prVariant(pr())).toBe('review')
  })
})

describe('mondayVariant', () => {
  it('maps Monday labels ignoring case', () => {
    expect(mondayVariant('En Desarrollo')).toBe('progress')
    expect(mondayVariant('En review')).toBe('review')
    expect(mondayVariant('Listo')).toBe('done')
    expect(mondayVariant('Por hacer')).toBe('neutral')
  })
})

describe('prStateLabel', () => {
  it('names the state of a pull request in a word', () => {
    expect(prStateLabel(pr())).toBe('review')
    expect(prStateLabel(pr({ isDraft: true }))).toBe('borrador')
    expect(prStateLabel(pr({ state: 'MERGED' }))).toBe('mergeado')
    expect(prStateLabel(pr({ reviewDecision: 'APPROVED' }))).toBe('aprobado')
    expect(prStateLabel(pr({ reviewDecision: 'CHANGES_REQUESTED' }))).toBe('con cambios')
    expect(prStateLabel(pr({ state: 'CLOSED' }))).toBe('cerrado')
  })
})
