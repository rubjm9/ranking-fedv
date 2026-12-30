import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import rankingStateService from '@/services/rankingStateService'

const HUB_URL = '/admin/seasons'
/** Pantallas que ya muestran este aviso dentro de «Qué toca ahora». */
const PAGES_WITH_NEXT_STEP = ['/admin', '/admin/dashboard', HUB_URL]

interface RankingStaleBannerProps {
  embedded?: boolean
}

/** Único aviso del panel: hay resultados cambiados que el ranking no recoge. */
const RankingStaleBanner: React.FC<RankingStaleBannerProps> = ({ embedded = false }) => {
  const { pathname } = useLocation()
  const { data: state } = useQuery({
    queryKey: ['ranking-state'],
    queryFn: () => rankingStateService.getRankingState(),
    staleTime: 30_000,
  })

  if (!state?.isDirty || (!embedded && PAGES_WITH_NEXT_STEP.includes(pathname))) return null

  return (
    <div
      role="status"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden="true" />
        <div>
          <h3 className="font-medium text-content">Ranking desactualizado</h3>
          <p className="mt-1 text-sm text-content-muted">{state.message}</p>
        </div>
      </div>
      {pathname !== HUB_URL && (
        <Link to={HUB_URL} className="btn-primary inline-flex shrink-0 items-center gap-2 self-start">
          Ir a Temporadas y ranking
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}

export default RankingStaleBanner
