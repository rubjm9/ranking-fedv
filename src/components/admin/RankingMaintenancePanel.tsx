import React, { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw, CheckCircle, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import rankingUpdateService, { type UpdateResult } from '@/services/rankingUpdateService'
import { invalidateRankingQueries } from '@/utils/invalidateRankingQueries'

interface RankingMaintenancePanelProps {
  disabled?: boolean
}

/** Recálculo completo: solo para corregir algo que ya estaba cerrado. */
const RankingMaintenancePanel: React.FC<RankingMaintenancePanelProps> = ({ disabled = false }) => {
  const queryClient = useQueryClient()
  const [isRebuilding, setIsRebuilding] = useState(false)
  const [lastResult, setLastResult] = useState<UpdateResult | null>(null)

  const handleRebuild = async () => {
    if (
      !window.confirm(
        '¿Recalcular todo? Se vuelven a calcular todas las temporadas, también las cerradas, y puede cambiar el histórico. Puede tardar varios minutos.'
      )
    ) {
      return
    }

    setIsRebuilding(true)
    setLastResult(null)
    try {
      const result = await rankingUpdateService.rebuildEverything()
      setLastResult(result)
      if (result.success) toast.success(result.message)
      else toast.error(result.message)
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Error desconocido')
    } finally {
      setIsRebuilding(false)
      invalidateRankingQueries(queryClient)
    }
  }

  return (
    <div className="bg-surface shadow rounded-lg p-6">
      <h2 className="text-lg font-semibold text-content mb-2">Corregir temporadas cerradas</h2>
      <p className="text-sm text-content-muted mb-4">
        Solo hace falta si cambias un resultado de una temporada ya terminada. En el día a día basta
        con cerrar cada subtemporada.
      </p>
      <button
        type="button"
        onClick={handleRebuild}
        disabled={isRebuilding || disabled}
        className="btn-outline inline-flex items-center gap-2 disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${isRebuilding ? 'animate-spin' : ''}`} aria-hidden="true" />
        {isRebuilding ? 'Recalculando...' : 'Recalcular todo'}
      </button>

      {lastResult && (
        <div
          className={`mt-4 rounded-lg border p-4 ${
            lastResult.success ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200' : 'bg-red-50 dark:bg-red-950/40 border-red-200'
          }`}
        >
          <div className="flex items-start gap-2 mb-3">
            {lastResult.success ? (
              <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-300 shrink-0" />
            )}
            <p className={`text-sm font-medium ${lastResult.success ? 'text-emerald-900 dark:text-emerald-300' : 'text-red-900 dark:text-red-300'}`}>
              {lastResult.message}
            </p>
          </div>
          <div className="space-y-2 text-xs text-content-muted">
            {[
              { label: 'Posiciones', step: lastResult.steps.recomputePositions },
              { label: 'Coeficientes regionales', step: lastResult.steps.regionalCoefficients },
              { label: 'Puntos por temporada', step: lastResult.steps.regenerateSeasons },
              { label: 'Rankings públicos', step: lastResult.steps.rebuildRankings },
            ].map(({ label, step }) => (
              <div key={label} className="flex items-center gap-2">
                {step.success ? (
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                )}
                <span>
                  <strong>{label}:</strong> {step.message || '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default RankingMaintenancePanel
