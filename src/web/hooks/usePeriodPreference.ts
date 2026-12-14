import { useCallback, useState } from 'react'
import type { PeriodKind } from '../../domain/types'
import { parsePeriod } from '../../domain/navigation'
import { readStored, writeStored } from '../data/localStore'

const PREFERENCE_KEY = 'daily:vista'

export const usePeriodPreference = (): [PeriodKind, (period: PeriodKind) => void] => {
  const [period, setPeriod] = useState<PeriodKind>(() => parsePeriod(readStored(PREFERENCE_KEY)))

  const choose = useCallback((next: PeriodKind): void => {
    writeStored(PREFERENCE_KEY, next)
    setPeriod(next)
  }, [])

  return [period, choose]
}
