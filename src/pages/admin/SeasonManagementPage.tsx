import React, { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Lock, BarChart3, CheckCircle, Clock, Timer, Minus } from 'lucide-react'
import toast from 'react-hot-toast'
import seasonPointsService from '../../services/seasonPointsService'
import seasonService from '../../services/seasonService'
import teamSeasonRankingsService from '../../services/teamSeasonRankingsService'
import subseasonAdminService, {
  type SubseasonId
} from '../../services/subseasonAdminService'
import { regionsService } from '../../services/apiService'
import RankingMaintenancePanel from '@/components/admin/RankingMaintenancePanel'
import RankingStaleBanner from '@/components/admin/RankingStaleBanner'
import { formatPoints } from '@/utils/rankingCalculations'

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
  const [isLoading, setIsLoading] = useState(false)
  const [selectedSeason, setSelectedSeason] = useState('')
  const [seasonStats, setSeasonStats] = useState<any>(null)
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

  // Precargar la temporada más reciente
  useEffect(() => {
    if (seasonsList?.length && !selectedSeason) {
      setSelectedSeason(seasonsList[0].value)
    }
  }, [seasonsList, selectedSeason])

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
    if (!selectedSeason) {
      toast.error('Selecciona una temporada')
      return
    }

    if (
      !confirm(
        `¿Cerrar temporada ${selectedSeason}? Se marcará como completa y se calcularán los coeficientes regionales para la siguiente temporada.`
      )
    ) {
      return
    }

    setIsLoading(true)
    try {
      const closeResult = await seasonPointsService.closeSeason(selectedSeason)
      if (!closeResult.success) {
        toast.error(closeResult.message)
        return
      }

      const coeffResult = await seasonService.calculateAndSaveRegionalCoefficients(selectedSeason)
      if (coeffResult.saved > 0) {
        toast.success(
          `${closeResult.message}. ${coeffResult.saved} coeficientes regionales guardados.`
        )
      } else {
        toast.success(closeResult.message)
      }
      queryClient.invalidateQueries({ queryKey: ['regional-coefficients'] })
    } catch (error: any) {
      toast.error(`Error: ${error.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleGetStats = async () => {
    if (!selectedSeason) {
      toast.error('Selecciona una temporada')
      return
    }

    setIsLoading(true)
    try {
      const stats = await seasonPointsService.getSeasonStats(selectedSeason)
      setSeasonStats(stats)
      toast.success('Estadísticas obtenidas')
    } catch (error: any) {
      toast.error(`Error: ${error.message}`)
    } finally {
      setIsLoading(false)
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

    setLoadingSubseason(subseason)
    try {
      const recalcResult = await seasonPointsService.calculateAndSaveSeasonPoints(
        selectedSeason,
        undefined
      )
      if (!recalcResult.success) {
        toast.error(recalcResult.message)
        return
      }

      const rankingResult = await seasonPointsService.calculateSubseasonRankings(
        selectedSeason,
        subseason
      )
      if (!rankingResult.success) {
        toast.error(rankingResult.message)
        return
      }

      const globalResult = await teamSeasonRankingsService.closeSubseason(selectedSeason, subseason)
      if (!globalResult.success) {
        toast.error(globalResult.message)
        return
      }

      toast.success(
        monitorData?.subseasonClosed?.[subseason]
          ? `Subtemporada ${subseason} recalculada correctamente`
          : `Subtemporada ${subseason} cerrada correctamente`
      )
      queryClient.invalidateQueries({ queryKey: ['subseason-monitor', selectedSeason] })
      queryClient.invalidateQueries({ queryKey: ['ranking-optimized'] })
      queryClient.invalidateQueries({ queryKey: ['general-ranking-optimized'] })
      queryClient.invalidateQueries({ queryKey: ['most-recent-season'] })
      queryClient.invalidateQueries({ queryKey: ['most-recent-seasons-all'] })
      queryClient.invalidateQueries({ queryKey: ['published-seasons'] })
    } catch (err: any) {
      toast.error(err?.message || 'Error al procesar')
    } finally {
      setLoadingSubseason(null)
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
          Monitor de subtemporadas, actualización del ranking y cierre de temporada
        </p>
      </div>

      <RankingStaleBanner />

      {/* Selector de temporada */}
      <div className="bg-surface shadow rounded-lg p-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="temporada-select" className="block text-sm font-medium text-content-muted mb-1">Temporada</label>
            <select
              id="temporada-select"
              value={selectedSeason}
              onChange={e => {
                setSelectedSeason(e.target.value)
                setSeasonStats(null)
              }}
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
            Revisa los campeonatos por subtemporada y ciérralos o recalcúlalos cuando corresponda.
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
                      Recalcular subtemporadas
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
                          <button
                            type="button"
                            onClick={() => handleCloseOrRecalculate(subId)}
                            disabled={!!loadingSubseason}
                            className="btn-primary inline-flex items-center gap-1.5 text-xs py-1.5 px-2.5 disabled:opacity-50"
                          >
                            {loadingSubseason === subId ? (
                              <>
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                Procesando...
                              </>
                            ) : monitorData.subseasonClosed?.[subId] ? (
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
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-content-subtle py-4">No se pudieron cargar los datos.</p>
          )}
        </div>
      )}

      <RankingMaintenancePanel selectedSeason={selectedSeason} />

      {/* Acciones por temporada */}
      <div className="bg-surface shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-content mb-4">Cierre y estadísticas</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={handleCloseSeason}
            disabled={isLoading || !selectedSeason}
            className="flex items-center justify-center space-x-2 px-4 py-3 bg-orange-700 text-white rounded-lg hover:bg-orange-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <Lock className="w-4 h-4" />
            <span>Cerrar temporada</span>
          </button>

          <button
            onClick={handleGetStats}
            disabled={isLoading || !selectedSeason}
            className="flex items-center justify-center space-x-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <BarChart3 className="w-4 h-4" />
            <span>Estadísticas</span>
          </button>
        </div>
        <div className="mt-4 text-sm text-content-muted space-y-1">
          <p>
            <strong>Cerrar temporada:</strong> marca la temporada como completa y calcula coeficientes
            regionales para la siguiente.
          </p>
          <p>
            <strong>Cerrar subtemporada:</strong> usa los botones del monitor cuando termine cada
            subtemporada.
          </p>
          <p>
            <strong>Regenerar puntos o ranking completo:</strong> usa la actualización inteligente
            más arriba.
          </p>
        </div>
      </div>

      {/* Estadísticas de temporada */}
      {seasonStats && (
        <div className="bg-surface shadow rounded-lg p-6">
          <h2 className="text-lg font-semibold text-content mb-4">
            Estadísticas de {selectedSeason}
          </h2>

          <div className="mb-4">
            <p className="text-sm text-content-muted">
              <strong>Total de equipos:</strong> {seasonStats.total_teams}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.keys(seasonStats.categories || {}).map(category => (
              <div key={category} className="bg-surface-muted rounded-lg p-4">
                <h3 className="text-sm font-semibold text-content mb-2">
                  {category.replace('_', ' ')}
                </h3>
                <div className="space-y-1 text-sm text-content-muted">
                  <p><strong>Equipos:</strong> {seasonStats.categories[category].teams}</p>
                  <p><strong>Total puntos:</strong> {formatPoints(seasonStats.categories[category].total_points, 1)}</p>
                  <p><strong>Promedio:</strong> {formatPoints(seasonStats.categories[category].avg_points, 1)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default SeasonManagementPage
