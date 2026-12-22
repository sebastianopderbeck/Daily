import { CLOSE_OPTIONS, closeKey, forMeKey, linkKey, parseAnswers, resolveRequest, serializeAnswers, withAnswer } from './pendingAnswers'
import type { Certainty, LinkTarget, RequestLink } from './types'
import { at, pendingRequest, prTarget } from './__fixtures__/builders'

const PERMALINK = 'https://acme.slack.com/archives/C1/p1'

const link = (target: LinkTarget, certainty: Certainty = 'seguro', question: string | null = null): RequestLink => ({
  id: target.kind === 'pr' ? `pr:${target.repo}#${target.number}` : `tema:${target.kind}`,
  certainty,
  question,
  target,
})

const merged = prTarget({ state: 'MERGED', mergedAt: at('13:00') })
const topicTarget: LinkTarget = {
  kind: 'tema',
  day: '2026-12-18',
  topicId: 't1',
  repo: 'acme/web-app',
  branch: 'feat/x',
  name: 'Filtro',
  start: at('15:00', '2026-12-18'),
  end: at('16:40', '2026-12-18'),
}

describe('keys', () => {
  it('arma una clave por pregunta', () => {
    expect(forMeKey(PERMALINK)).toBe(`${PERMALINK}|para-mi`)
    expect(linkKey(PERMALINK, 'pr:a#1')).toBe(`${PERMALINK}|vinculo|pr:a#1`)
    expect(closeKey(PERMALINK)).toBe(`${PERMALINK}|cierre`)
  })
})

describe('parseAnswers', () => {
  it('devuelve vacío si no es un JSON de objeto', () => {
    expect(parseAnswers(null)).toEqual({})
    expect(parseAnswers('no json')).toEqual({})
    expect(parseAnswers('[1]')).toEqual({})
  })

  it('descarta valores y claves que no corresponden', () => {
    expect(parseAnswers('{"a|cierre":"quizas","b|cierre":3}')).toEqual({})
    expect(parseAnswers('{"a|cierre":"si","b|para-mi":"hecho","c":"si","d|vinculo|x":"no-va"}')).toEqual({})
  })

  it('conserva si, no, hecho y no-va en claves con formato correcto', () => {
    const raw = { 'a|cierre': 'hecho', 'b|cierre': 'no-va', 'c|para-mi': 'no', 'd|vinculo|pr:x#1': 'si' }
    expect(parseAnswers(JSON.stringify(raw))).toEqual(raw)
  })
})

describe('withAnswer', () => {
  it('agrega, reemplaza y borra sin mutar', () => {
    const base = { a: 'si' }
    expect(withAnswer(base, 'b', 'no')).toEqual({ a: 'si', b: 'no' })
    expect(withAnswer(base, 'a', 'no')).toEqual({ a: 'no' })
    expect(withAnswer(base, 'a', null)).toEqual({})
    expect(base).toEqual({ a: 'si' })
  })
})

describe('serializeAnswers', () => {
  it('guarda el mapa como JSON y nada cuando queda vacío', () => {
    const answers = { 'a|cierre': 'hecho' }
    expect(parseAnswers(serializeAnswers(answers))).toEqual(answers)
    expect(serializeAnswers({})).toBeNull()
  })
})

describe('CLOSE_OPTIONS', () => {
  it('ofrece cerrar como hecho o descartarlo', () => {
    expect(CLOSE_OPTIONS.map(({ label }) => label)).toEqual(['Ya está', 'No va'])
    const placements = CLOSE_OPTIONS.map(({ value }) => resolveRequest(pendingRequest(), { [closeKey(PERMALINK)]: value }).placement)
    expect(placements).toEqual(['hecho', 'descartado'])
  })
})

describe('resolveRequest', () => {
  it('pone hecho a lo que el usuario cerró', () => {
    const result = resolveRequest(pendingRequest(), { [closeKey(PERMALINK)]: 'hecho' })
    expect(result).toMatchObject({ placement: 'hecho', mark: 'marcada por vos', undoKey: closeKey(PERMALINK), questions: [] })
  })

  it('descarta lo que el usuario cerró como no va', () => {
    const result = resolveRequest(pendingRequest(), { [closeKey(PERMALINK)]: 'no-va' })
    expect(result.placement).toBe('descartado')
    expect(result.undoKey).toBe(closeKey(PERMALINK))
  })

  it('descarta lo que no es para el usuario', () => {
    const result = resolveRequest(pendingRequest(), { [forMeKey(PERMALINK)]: 'no' })
    expect(result).toMatchObject({ placement: 'descartado', undoKey: forMeKey(PERMALINK) })
  })

  it('el cierre gana sobre el resto de las respuestas', () => {
    const answers = { [closeKey(PERMALINK)]: 'hecho', [forMeKey(PERMALINK)]: 'no' }
    expect(resolveRequest(pendingRequest(), answers).placement).toBe('hecho')
  })

  it('manda a por confirmar un pedido dudoso con su pregunta', () => {
    const request = pendingRequest({ forMe: 'dudoso', author: 'Pablo', quote: 'no me toma el CUIT' })
    const result = resolveRequest(request, {})
    expect(result.placement).toBe('por-confirmar')
    expect(result.questions).toEqual([
      {
        key: forMeKey(PERMALINK),
        permalink: PERMALINK,
        text: '"no me toma el CUIT"',
        detail: '#dev · Pablo · ¿es un pedido para vos?',
        options: [
          { label: 'Sí', value: 'si' },
          { label: 'No es para mí', value: 'no' },
        ],
      },
    ])
  })

  it('usa el título si el pedido no trae frase', () => {
    const result = resolveRequest(pendingRequest({ forMe: 'dudoso', quote: null }), {})
    expect(result.questions[0]?.text).toBe('"Agregar filtro por fecha"')
  })

  it('sigue su camino cuando dicen que sí es para el usuario', () => {
    const result = resolveRequest(pendingRequest({ forMe: 'dudoso' }), { [forMeKey(PERMALINK)]: 'si' })
    expect(result).toMatchObject({ placement: 'sin-empezar', questions: [] })
  })

  it('pregunta por un PR mergeado dudoso y lo deja sin empezar', () => {
    const request = pendingRequest({ links: [link(merged, 'dudoso')] })
    const result = resolveRequest(request, {})
    expect(result).toMatchObject({ placement: 'sin-empezar', doubtful: true })
    expect(result.questions).toEqual([
      {
        key: linkKey(PERMALINK, 'pr:acme/web-app#421'),
        permalink: PERMALINK,
        text: '"Falta el filtro por fecha"',
        detail: '¿Lo resolvió #421?',
        options: [
          { label: 'Sí, ya está', value: 'si' },
          { label: 'No, sigue pendiente', value: 'no' },
        ],
      },
    ])
  })

  it('usa la pregunta del vínculo si la trae', () => {
    const request = pendingRequest({ links: [link(merged, 'dudoso', '¿Lo resolvió #421 (chat)?')] })
    expect(resolveRequest(request, {}).questions[0]?.detail).toBe('¿Lo resolvió #421 (chat)?')
  })

  it('pregunta por un tema dudoso con otras opciones', () => {
    const result = resolveRequest(pendingRequest({ links: [link(topicTarget, 'dudoso')] }), {})
    expect(result.questions[0]?.detail).toBe('¿Es la sesión del Vie 18 15:00–16:40?')
    expect(result.questions[0]?.options.map((option) => option.label)).toEqual(['Sí, es eso', 'No es eso'])
  })

  it('confirma como hecho el PR mergeado al que dijeron que sí', () => {
    const request = pendingRequest({ links: [link(merged, 'dudoso')] })
    const key = linkKey(PERMALINK, 'pr:acme/web-app#421')
    const result = resolveRequest(request, { [key]: 'si' })
    expect(result).toMatchObject({ placement: 'hecho', mark: 'confirmado por vos', undoKey: key, doubtful: false, questions: [] })
  })

  it('deja de preguntar cuando dicen que no', () => {
    const request = pendingRequest({ links: [link(merged, 'dudoso')] })
    const result = resolveRequest(request, { [linkKey(PERMALINK, 'pr:acme/web-app#421')]: 'no' })
    expect(result).toMatchObject({ placement: 'sin-empezar', doubtful: false, questions: [] })
  })

  it('un PR mergeado seguro es hecho sin marca', () => {
    const result = resolveRequest(pendingRequest({ links: [link(merged)] }), {})
    expect(result).toMatchObject({ placement: 'hecho', mark: null, undoKey: null, questions: [] })
  })

  it('no pregunta por vínculos de un pedido hecho', () => {
    const request = pendingRequest({ links: [link(merged), link(topicTarget, 'dudoso')] })
    expect(resolveRequest(request, {}).questions).toEqual([])
  })

  it('pregunta por otro vínculo dudoso aunque uno ya esté contestado', () => {
    const other = prTarget({ number: 430, state: 'MERGED', mergedAt: at('14:00') })
    const request = pendingRequest({ links: [link(merged, 'dudoso'), link(other, 'dudoso')] })
    const result = resolveRequest(request, { [linkKey(PERMALINK, 'pr:acme/web-app#421')]: 'no' })
    expect(result.questions.map((question) => question.detail)).toEqual(['¿Lo resolvió #430?'])
  })
})
