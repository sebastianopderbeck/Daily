import type { RowNeighbours } from '../../domain/inboxNeighbours'
import type { FocusTarget } from './viewTransition'

type FocusData = 'pedido' | 'grupo' | 'pregunta'

const withData = (key: FocusData, value: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(`[data-${key}]`)].find((element) => element.dataset[key] === value) ?? null

const firstPresent = (elements: (HTMLElement | null)[]): HTMLElement | null => elements.find((element) => element !== null) ?? null

export const rowFocusTarget =
  (permalink: string, { groupId, permalinks }: RowNeighbours, fallbackId: string): FocusTarget =>
  () =>
    withData('pedido', permalink) ??
    firstPresent(permalinks.map((neighbour) => withData('pedido', neighbour))) ??
    (groupId ? withData('grupo', groupId) : null) ??
    document.getElementById(fallbackId)

export const questionFocusTarget =
  (keys: string[], fallbackIds: string[]): FocusTarget =>
  () =>
    firstPresent(keys.map((key) => withData('pregunta', key)?.querySelector<HTMLElement>('button') ?? null)) ??
    firstPresent(fallbackIds.map((id) => document.getElementById(id)))
