import { useEffect, useState } from 'react'
import type { RoutePeriod } from '../../domain/types'
import { readStored, writeStored } from '../data/localStore'
import type { DailyData } from '../data/readDaily'

const LANDING_USED_KEY = 'daily:landing-usado'

export const useLandingOnce = (daily: DailyData): RoutePeriod | null => {
  const [landing] = useState<RoutePeriod | null>(() => (daily.landing === 'semana' && readStored(LANDING_USED_KEY) !== daily.generatedAt ? 'semana' : null))

  useEffect(() => {
    if (landing === 'semana') writeStored(LANDING_USED_KEY, daily.generatedAt)
  }, [landing, daily.generatedAt])

  return landing
}
