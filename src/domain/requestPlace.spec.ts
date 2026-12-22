import { placeLabel, sourceLabel } from './requestPlace'

describe('placeLabel', () => {
  it('nombra el canal, el hilo y el mensaje directo', () => {
    expect(placeLabel({ kind: 'canal', channel: 'soporte-web' })).toBe('#soporte-web')
    expect(placeLabel({ kind: 'hilo', channel: 'producto' })).toBe('Hilo en #producto')
    expect(placeLabel({ kind: 'dm', person: 'Lu' })).toBe('DM con Lu')
  })
})

describe('sourceLabel', () => {
  it('agrupa canal e hilo bajo el canal y los DMs bajo Mensajes directos', () => {
    expect(sourceLabel({ kind: 'canal', channel: 'producto' })).toBe('#producto')
    expect(sourceLabel({ kind: 'hilo', channel: 'producto' })).toBe('#producto')
    expect(sourceLabel({ kind: 'dm', person: 'Lu' })).toBe('Mensajes directos')
  })
})
