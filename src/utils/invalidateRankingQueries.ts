import type { QueryClient } from '@tanstack/react-query'

/** Consultas que dependen de los cálculos del ranking o de los resultados. */
const RANKING_QUERY_KEYS = [
  'subseason-monitor',
  'ranking-state',
  'ranking-optimized',
  'general-ranking-optimized',
  'most-recent-season',
  'most-recent-seasons-all',
  'published-seasons',
  'regional-coefficients',
  'regional-coefficient-seasons',
  'admin-dashboard-stats',
  'admin-dashboard-actions',
  'admin-dashboard-health',
  'admin-dashboard-subseasons',
]

export const invalidateRankingQueries = (queryClient: QueryClient): void => {
  RANKING_QUERY_KEYS.forEach((key) => {
    void queryClient.invalidateQueries({ queryKey: [key] })
  })
}
