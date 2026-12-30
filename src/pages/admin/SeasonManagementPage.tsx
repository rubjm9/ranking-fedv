import React, { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Lock, CheckCircle, Clock, Timer, Minus } from 'lucide-react'
import toast from 'react-hot-toast'
import rankingUpdateService from '../../services/rankingUpdateService'
import teamSeasonRankingsService from '../../services/teamSeasonRankingsService'
import subseasonAdminService, {
  type SubseasonId
} from '../../services/subseasonAdminService'
import { regionsService } from '../../services/apiService'
import NextStepCard from '@/components/admin/NextStepCard'
import { useNextStep } from '@/hooks/useNextStep'
import RankingMaintenancePanel from '@/components/admin/RankingMaintenancePanel'
import { useAuth } from '@/contexts/SimpleAuthContext'
import { invalidateRankingQueries } from '@/utils/invalidateRankingQueries'

const COLUMNS: { surface: string; category: string; subseason: SubseasonId }[] = [
  { surface: 'BEACH', category: 'MIXED', subseason: 1 },
  { surface: 'BEACH', category: 'OPEN', subseason: 2 },
  { surface: 'BEACH', category: 'WOMEN', subseason: 2 },
  { surface: 'GRASS', category: 'MIXED', subseason: 3 },
  { surface: 'GRASS', category: 'OPEN', subseason: 4 },
  { surface: 'GRASS', category: 'WOMEN', subseason: 4 }
]

const CATEGORY_LABEL: Record<string, string> = { MIXED: 'Mixto', OPEN: 'Open', WOMEN: 'Women' }

type CellState = 'none' | 'scheduled' | 'played'

interface TableRow {
  type: string
  label: string
  regionId?: string
}

const SeasonManagementPage: React.FC = () => {
  const { isAdmin } = useAuth()
  const [isClosingSeason, setIsClosingSeason] = useState(false)
  const [selectedSeason, setSelectedSeason] = useState('')
  const [loadingSubseason, setLoadingSubseason] = useState<SubseasonId | null>(null)
  const queryClient = useQueryClient()

  // Lista de temporadas (dropdown)
  const { data: seasonsList } = useQuery({
    queryKey: ['subseason-admin-seasons'],
    queryFn: () => subseasonAdminService.getSeasonsFromDb()
  })

  // Regiones (para las filas del monitor)
  const { data: regionsResponse } = useQuery({
    queryKey: ['regions-list'],
    queryFn: async () => {
      const res = await regionsService.getAll()
      if (!res.success) throw new Error(res.message)
      return res.data as Array<{ id: string; name: string }>
    }
  })

  const regions = regionsResponse ?? []

  // Precargar la temporada en la que hay trabajo
  const { data: panelStatus, isError: panelStatusFailed } = useNextStep()
  const workSeason = panelStatus?.monitor.season ?? (panelStatusFailed ? seasonsList?.[0]?.value : undefined)
  useEffect(() => {
    if (workSeason && !selectedSeason) setSelectedSeason(workSeason)
  }, [workSeason, selectedSeason])

  // Monitor de torneos por subtemporada
  const { data: monitorData, isLoading: loadingMonitor } = useQuery({
    queryKey: ['subseason-monitor', selectedSeason],
    queryFn: () => subseasonAdminService.getMonitorData(selectedSeason),
    enabled: !!selectedSeason
  })

  const tableRows: TableRow[] = [
    { type: 'CE1', label: 'Primera división' },
    { type: 'CE2', label: 'Segunda división' },
    ...regions.map(r => ({ type: 'REGIONAL', label: `Regional – ${r.name}`, regionId: r.id }))
  ]

  const handleCloseSeason = async () => {
    if (
      !window.confirm(
        `¿Cerrar la temporada ${selectedSeason}? Se calcularán los coeficientes regionales que se aplicarán la temporada siguiente.`
      )
    ) {
      return
    }

    setIsClosingSeason(true)
    try {
      const result = await rankingUpdateService.closeSeason(selectedSeason)
      if (result.success) toast.success(result.message)
      else toast.error(result.message)
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Error al cerrar la temporada')
    } finally {
      setIsClosingSeason(false)
      invalidateRankingQueries(queryClient)
    }
  }

  // Cerrar o recalcular una subtemporada concreta (flujo completo)
  const handleCloseOrRecalculate = async (subseason: SubseasonId) => {
    if (!selectedSeason) {
      toast.error('Selecciona una temporada')
      return
    }

    const block = monitorData?.subseasons.find(s => s.id === subseason)
    if (!block) return

    const blockReason = await teamSeasonRankingsService
      .getCloseBlockReason(selectedSeason, subseason)
      .catch(() => 'No se ha podido comprobar qué subtemporadas están cerradas. Inténtalo de nuevo.')
    if (blockReason) {
      toast.error(blockReason)
      return
    }

    if (
      !block.tournaments.some(t => t.hasPositions) &&
      !window.confirm(
        `No hay ningún resultado de ${block.label} en ${selectedSeason}. Si continúas, contará como una temporada sin puntos. ¿Continuar?`
      )
    ) {
      return
    }

    const ce1OrCe2WithoutPositions = block.tournaments.filter(
      t => (t.type === 'CE1' || t.type === 'CE2') && !t.hasPositions
    )
    if (ce1OrCe2WithoutPositions.length > 0) {
      const names = ce1OrCe2WithoutPositions.map(t => `${t.name} (${t.type})`).join(', ')
      const ok = window.confirm(
        `Faltan 1ª División o 2ª División por introducir: ${names}. ¿Continuar de todos modos?`
      )
      if (!ok) return
    }

    if (
      !monitorData?.subseasonClosed[subseason] &&
      !window.confirm(
        `¿Cerrar ${block.label} de ${selectedSeason}? Se calculará el ranking y se verá en la web pública. Si luego corriges un resultado, podrás recalcularlo.`
      )
    ) {
      return
    }

    setLoadingSubseason(subseason)
    try {
      const result = await rankingUpdateService.closeSubseason(selectedSeason, subseason)
      if (result.success) toast.success(result.message)
      else toast.error(result.message)
    } catch (err: any) {
      toast.error(err?.message || 'Error al procesar')
    } finally {
      setLoadingSubseason(null)
      invalidateRankingQueries(queryClient)
    }
  }

  const formatDate = (iso: string | null) => {
    if (!iso) return '—'
    try {
      const d = new Date(iso)
      return d.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })
    } catch {
      return iso
    }
  }

  const getCellState = (
    type: string,
    surface: string,
    category: string,
    regionId?: string
  ): CellState => {
    if (!monitorData?.flatTournaments) return 'none'
    const list = monitorData.flatTournaments.filter(
      t =>
        t.type === type &&
        t.surface === surface &&
        t.category === category &&
        (type !== 'REGIONAL' || t.regionId === regionId)
    )
    if (list.length === 0) return 'none'
    const hasPlayed = list.some(t => t.positionCount > 0)
    return hasPlayed ? 'played' : 'scheduled'
  }

  const renderCellIcon = (state: CellState) => {
    if (state === 'none') {
      return (
        <span className="inline-flex text-content-subtle" title="Sin campeonato">
          <Minus className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Sin campeonato</span>
        </span>
      )
    }
    if (state === 'scheduled') {
      return (
        <span className="inline-flex text-amber-500" title="Programado, sin resultados todavía">
          <Timer className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Programado, sin resultados todavía</span>
        </span>
      )
    }
    return (
      <span className="inline-flex text-green-600 dark:text-green-300" title="Jugado, con resultados registrados">
        <CheckCircle className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Jugado, con resultados registrados</span>
      </span>
    )
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="page-header-title">Temporadas y ranking</h1>
        <p className="text-content-muted mt-1">
          Mete los resultados, cierra cada subtemporada cuando termine y, después de la cuarta, cierra
          la temporada
        </p>
      </div>

      <NextStepCard onSeasonsPage />

      {/* Selector de temporada */}
      <div className="bg-surface shadow rounded-lg p-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="temporada-select" className="block text-sm font-medium text-content-muted mb-1">Temporada</label>
            <select
              id="temporada-select"
              value={selectedSeason}
              onChange={e => setSelectedSeason(e.target.value)}
              className="block rounded-md border border-line-strong bg-surface py-2 pl-3 pr-10 text-sm focus:border-blue-500 focus:ring-blue-500"
            >
              <option value="">Selecciona una temporada</option>
              {(seasonsList || []).map(s => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          {monitorData?.lastUpdated && (
            <div className="flex items-center gap-2 text-sm text-content-muted">
              <Clock className="w-4 h-4" />
              <span>Última actualización: {formatDate(monitorData.lastUpdated)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Monitor de subtemporadas */}
      {selectedSeason && (
        <div className="bg-surface shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-content mb-2">Estado de subtemporadas</h2>
          <p className="text-sm text-content-muted mb-4">
            Al cerrar una subtemporada se calculan sus puntos y el ranking. Si después corriges un
            resultado, pulsa «Recalcular».
          </p>
          {loadingMonitor ? (
            <p className="text-content-subtle py-4">Cargando datos...</p>
          ) : monitorData ? (
            <div className="data-table-wrapper rounded-lg border border-line bg-surface">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted">
                    <th rowSpan={2} className="px-4 py-3 text-left font-medium text-content-muted border-r border-line w-48 align-middle">
                      Campeonato
                    </th>
                    <th colSpan={3} className="px-2 py-3 text-center font-medium text-content-muted border-r border-line bg-surface-muted">
                      Playa
                    </th>
                    <th colSpan={3} className="px-2 py-3 text-center font-medium text-content-muted border-r border-line last:border-r-0 bg-surface-muted">
                      Césped
                    </th>
                  </tr>
                  <tr className="border-b border-line bg-surface-muted">
                    {COLUMNS.map(col => (
                      <th
                        key={`${col.surface}-${col.category}`}
                        className="px-3 py-2 text-center font-medium text-content-muted border-r border-line last:border-r-0 min-w-[4rem]"
                      >
                        {CATEGORY_LABEL[col.category] || col.category}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => (
                    <tr key={row.type === 'REGIONAL' && row.regionId ? `REGIONAL-${row.regionId}` : row.type} className="border-b border-line hover:bg-surface-muted">
                      <td className="px-4 py-2 font-medium text-content border-r border-line whitespace-nowrap">
                        {row.label}
                      </td>
                      {COLUMNS.map(col => {
                        const state = getCellState(row.type, col.surface, col.category, row.regionId)
                        return (
                          <td
                            key={`${col.surface}-${col.category}`}
                            className="px-3 py-2 text-center border-r border-line last:border-r-0"
                          >
                            {renderCellIcon(state)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-line bg-surface-muted">
                    <td className="px-4 py-3 font-medium text-content-muted border-r border-line">
                      Subtemporada
                    </td>
                    {([1, 2, 3, 4] as SubseasonId[]).map(subId => {
                      const colIndices = COLUMNS.map((c, i) => (c.subseason === subId ? i : null)).filter(
                        (i): i is number => i !== null
                      )
                      const colSpan = colIndices.length
                      return (
                        <td
                          key={subId}
                          colSpan={colSpan}
                          className="px-2 py-2 text-center border-r border-line last:border-r-0 align-middle"
                        >
                          {monitorData.subseasonClosed[subId] && !monitorData.subseasonRecalculable[subId] ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-content-muted">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              Cerrada
                            </span>
                          ) : !monitorData.subseasonClosed[subId] &&
                            subId > 1 &&
                            !monitorData.subseasonClosed[(subId - 1) as SubseasonId] ? (
                            <span className="text-xs text-content-muted">Después de la anterior</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCloseOrRecalculate(subId)}
                              disabled={!!loadingSubseason || isClosingSeason}
                              className="btn-primary inline-flex items-center gap-1.5 text-xs py-1.5 px-2.5 disabled:opacity-50"
                            >
                              {loadingSubseason === subId ? (
                                <>
                                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                  Procesando...
                                </>
                              ) : monitorData.subseasonClosed[subId] ? (
                                <>
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  Recalcular
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  Cerrar subtemporada
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
              <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2 text-xs text-content-muted">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle className="h-3.5 w-3.5 text-green-600 dark:text-green-300" aria-hidden="true" />
                  Con resultados
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  Creado, sin resultados
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  No hay campeonato
                </span>
              </p>
            </div>
          ) : (
            <p className="text-content-subtle py-4">No se pudieron cargar los datos.</p>
          )}
        </div>
      )}

      {monitorData && (
        <div className="bg-surface shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-content mb-2">Cierre de temporada</h2>
          <p className="text-sm text-content-muted mb-4">
            {monitorData.seasonClosed
              ? `La temporada ${selectedSeason} está cerrada. Sus coeficientes regionales ya están calculados.`
              : monitorData.closeSeasonBlockReason ??
              'Las cuatro subtemporadas están cerradas. Al cerrar la temporada se calculan los coeficientes regionales de la siguiente.'}
          </p>
          {!monitorData.seasonClosed && (
            <button
              type="button"
              onClick={handleCloseSeason}
              disabled={isClosingSeason || !!loadingSubseason || !!monitorData.closeSeasonBlockReason}
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isClosingSeason ? (
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              {isClosingSeason ? 'Cerrando...' : 'Cerrar temporada'}
            </button>
          )}
        </div>
      )}

      {isAdmin && <RankingMaintenancePanel disabled={isClosingSeason || !!loadingSubseason} />}
    </div>
  )
}

export default SeasonManagementPage
