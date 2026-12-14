import { keyedLines, scriptToText, textToScript } from './scriptText'

describe('scriptToText', () => {
  it('writes the sections and skips the empty ones', () => {
    expect(scriptToText({ ayer: ['a'], hoy: [], necesito: ['d'], source: 'rules' })).toBe('Ayer\n- a\n\nNecesito\n- d')
  })
})

describe('textToScript', () => {
  it('reads the sections back', () => {
    expect(textToScript('Ayer\n- a\n- b\n\nHoy\n- c\n\nNecesito\n- d')).toEqual({ ayer: ['a', 'b'], hoy: ['c'], necesito: ['d'] })
  })

  it('keeps loose lines as bullets of the current section', () => {
    expect(textToScript('Hice esto\n\nhoy\nsigo con aquello')).toEqual({ ayer: ['Hice esto'], hoy: ['sigo con aquello'], necesito: [] })
  })
})

describe('keyedLines', () => {
  it('gives repeated lines different keys', () => {
    expect(keyedLines(['a', 'b', 'a']).map((line) => line.key)).toEqual(['1:a', '1:b', '2:a'])
  })
})
