import { act, renderHook } from '@testing-library/react'
import { ANSWERS_STORAGE_KEY } from '../../domain/pendingAnswers'
import { usePendingAnswers } from './usePendingAnswers'

const FIRST = 'https://acme.slack.com/archives/C1/p1|cierre'
const SECOND = 'https://acme.slack.com/archives/C1/p2|para-mi'

const stored = (): unknown => JSON.parse(localStorage.getItem(ANSWERS_STORAGE_KEY) ?? 'null')

describe('usePendingAnswers', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('starts from the answers saved in the browser', () => {
    localStorage.setItem(ANSWERS_STORAGE_KEY, JSON.stringify({ [FIRST]: 'hecho' }))
    const { result } = renderHook(() => usePendingAnswers())
    expect(result.current[0]).toEqual({ [FIRST]: 'hecho' })
  })

  it('keeps both answers given in the same tick', () => {
    const { result } = renderHook(() => usePendingAnswers())
    act(() => {
      result.current[1](FIRST, 'hecho')
      result.current[1](SECOND, 'no')
    })
    expect(result.current[0]).toEqual({ [FIRST]: 'hecho', [SECOND]: 'no' })
    expect(stored()).toEqual({ [FIRST]: 'hecho', [SECOND]: 'no' })
  })

  it('forgets the saved answers when the last one is undone', () => {
    localStorage.setItem(ANSWERS_STORAGE_KEY, JSON.stringify({ [FIRST]: 'hecho' }))
    const { result } = renderHook(() => usePendingAnswers())
    act(() => result.current[1](FIRST, null))
    expect(result.current[0]).toEqual({})
    expect(localStorage.getItem(ANSWERS_STORAGE_KEY)).toBeNull()
  })

  it('keeps the same setter across renders', () => {
    const { result } = renderHook(() => usePendingAnswers())
    const [, setAnswer] = result.current
    act(() => setAnswer(FIRST, 'hecho'))
    expect(result.current[1]).toBe(setAnswer)
  })
})
