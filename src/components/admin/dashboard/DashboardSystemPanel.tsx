import React from 'react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import type { DashboardHealth } from '@/types'

interface DashboardSystemPanelProps {
  health?: DashboardHealth
  isLoading?: boolean
}

function formatLastUpdate(isoDate: string | null): string {
  if (!isoDate) return 'Sin datos'
  try {
    return formatDistanceToNow(new Date(isoDate), { addSuffix: true, locale: es })
  } catch {
    return 'Sin datos'
  }
}

const DashboardSystemPanel: React.FC<DashboardSystemPanelProps> = ({
  health,
  isLoading = false,
}) => {
  if (isLoading) {
    return (
      <div className="card animate-pulse space-y-3">
        <div className="h-6 bg-line rounded w-1/2" />
        {Array.from({ length: 4 }).map((_, row) => (
          <div key={row} className="flex justify-between">
            <div className="h-4 bg-surface-muted rounded w-1/3" />
            <div className="h-4 bg-line rounded w-1/4" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="card">
        <h3 className="text-lg font-semibold text-content mb-4">Estado del sistema</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-content-muted">Base de datos</span>
            <span className={health?.dbConnected ? 'badge-success' : 'badge-error'}>
              {health?.dbConnected ? 'Conectado' : 'Desconectado'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-content-muted">Último ranking publicado</span>
            <span className="text-sm font-medium text-content">{health?.currentSeason ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-content-muted">Última actividad de ranking</span>
            <span className="text-sm text-content">
              {formatLastUpdate(health?.lastRankingUpdate ?? null)}
            </span>
          </div>
          {health?.lastRankingRebuild &&
            health?.lastPointsUpdate &&
            new Date(health.lastPointsUpdate).getTime() >
              new Date(health.lastRankingRebuild).getTime() + 60_000 && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-content-muted">Rankings reconstruidos</span>
                <span className="text-sm text-amber-700 dark:text-amber-300">
                  {formatLastUpdate(health.lastRankingRebuild)}
                </span>
              </div>
            )}
          <div className="flex items-center justify-between">
            <span className="text-sm text-content-muted">Equipos con puntos en ranking</span>
            <span className="text-sm text-content">
              {health?.teamsWithRanking ?? 0} de {health?.totalTeamsInRanking ?? 0} registrados
            </span>
          </div>
        </div>
    </div>
  )
}

export default DashboardSystemPanel
