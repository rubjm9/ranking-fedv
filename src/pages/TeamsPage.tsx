import { useMemo, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { UsersRound, MapPin, Trophy, LayoutGrid, Table2, Shield, ArrowRight } from 'lucide-react'
import { teamsService, regionsService, getTeamPublicUrl } from '@/services/apiService'
import { homePageService } from '@/services/homePageService'
import hybridRankingService from '@/services/hybridRankingService'
import teamSeasonRankingsService from '@/services/teamSeasonRankingsService'
import { supabase } from '@/services/supabaseService'
import { ALL_RANKING_SURFACES } from '@/utils/coefficientCalculator'
import { useViewMode } from '@/hooks/useViewMode'
import { useUrlState, useUrlDebouncedState, useUrlBatch, useUrlNumberState } from '@/hooks/useUrlState'
import TeamLogo from '@/components/ui/TeamLogo'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import EmptyState from '@/components/ui/EmptyState'
import Pagination from '@/components/ui/Pagination'
import TableSkeleton from '@/components/ui/TableSkeleton'
import CardSkeleton from '@/components/ui/CardSkeleton'
import ErrorState from '@/components/ui/ErrorState'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { FilterBar, FilterSelect, ResultsLine, SearchField } from '@/components/ui/FilterBar'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import PageHeroStatsBar from '@/components/layout/PageHeroStatsBar'
import DataTable from '@/components/ui/DataTable'
import TableColumnFilter from '@/components/ui/TableColumnFilter'
import TeamModalityNames from '@/components/teams/TeamModalityNames'
import { getTeamModalityNameEntries } from '@/utils/teamNames'
import { formatPoints } from '@/utils/rankingCalculations'
import { usePageMeta } from '@/hooks/usePageMeta'

type SortField = 'name' | 'region' | 'location' | 'points' | 'historicalPoints'
type SortDirection = 'asc' | 'desc'

const ORDEN_POR_DEFECTO: SortField = 'name'
const DIRECCION_POR_DEFECTO: SortDirection = 'asc'
const POR_PAGINA_POR_DEFECTO = 20

/** Combinaciones de orden que ofrece la barra de filtros (la tabla permite el resto). */
const SORT_OPTIONS: { value: `${SortField}:${SortDirection}`; label: string }[] = [
  { value: 'name:asc', label: 'Nombre (A–Z)' },
  { value: 'name:desc', label: 'Nombre (Z–A)' },
  { value: 'points:desc', label: 'Más puntos de ranking general' },
  { value: 'historicalPoints:desc', label: 'Más puntos históricos' },
  { value: 'region:asc', label: 'Región' },
  { value: 'location:asc', label: 'Ubicación' },
]

const POINTS_TOOLTIP =
  'Puntos del equipo en el ranking general vigente: suma de las seis modalidades con el peso de cada temporada aplicado.'
const HISTORICAL_TOOLTIP =
  'Suma de todos los puntos conseguidos desde que hay registros, sin aplicar el peso por antigüedad.'

/** Misma fórmula que el ranking histórico general: suma de puntos base sin coeficientes temporales. */
const sumHistoricalPointsFromRow = (row: Record<string, unknown>): number =>
  ALL_RANKING_SURFACES.reduce((sum, surface) => sum + (Number(row[`${surface}_points`]) || 0), 0)

const TeamsPage = () => {
  usePageMeta({
    title: 'Equipos',
    description: 'Todos los equipos de ultimate frisbee de España, con su región y su posición en el ranking FEDV.',
  })

  const navigate = useNavigate()
  const [teamSearch, setTeamSearch, teamSearchEnUrl] = useUrlDebouncedState('q')
  const [locationSearch, setLocationSearch, locationSearchEnUrl] = useUrlDebouncedState('ubicacion')
  const [selectedRegion, setSelectedRegion] = useUrlState<string>('region', '')
  const [sortField] = useUrlState<SortField>('orden', ORDEN_POR_DEFECTO)
  const [sortDirection] = useUrlState<SortDirection>('dir', DIRECCION_POR_DEFECTO)
  const escribirUrl = useUrlBatch()
  // La página también va en la URL: volver de una ficha a la página 1 cuando
  // estabas en la 3 es la misma molestia que perder el filtro.
  const [currentPage, setCurrentPage] = useUrlNumberState('pagina', 1)
  const [itemsPerPage] = useUrlNumberState('por-pagina', POR_PAGINA_POR_DEFECTO)
  const [viewMode, setViewMode] = useViewMode()

  /** Cambiar el tamaño de página vuelve a la primera, o quedarías fuera de rango. */
  const cambiarPorPagina = (n: number) =>
    escribirUrl({
      'por-pagina': n === POR_PAGINA_POR_DEFECTO ? null : String(n),
      pagina: null,
    })

  /*
    Volver a la página 1 al cambiar un filtro, con dos salvedades:

    - No en el montaje, o una URL compartida con ?pagina=3 se resetearía sola al
      abrirla. Se comparan los valores en vez de contar ejecuciones, porque un
      guard de «primera vez» lo salta StrictMode en su segundo montaje.
    - Se depende de los valores ya asentados en la URL, no de los inmediatos:
      con los inmediatos esto se dispararía en cada pulsación del buscador.
  */
  const filtrosPrevios = useRef<string | null>(null)
  useEffect(() => {
    const clave = `${selectedRegion}|${teamSearchEnUrl}|${locationSearchEnUrl}`
    if (filtrosPrevios.current === clave) return
    const esPrimera = filtrosPrevios.current === null
    filtrosPrevios.current = clave
    if (!esPrimera && currentPage !== 1) setCurrentPage(1)
  }, [selectedRegion, teamSearchEnUrl, locationSearchEnUrl])

  const {
    data: teamsData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['teams'],
    queryFn: () => teamsService.getAll(),
  })

  const { data: regionsData } = useQuery({
    queryKey: ['regions'],
    queryFn: () => regionsService.getAll(),
  })

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['teams-stats'],
    queryFn: () => homePageService.getMainStats(),
  })

  const { data: generalRankingPoints } = useQuery({
    queryKey: ['teams-general-ranking-points'],
    queryFn: async () => {
      const season = await hybridRankingService.getMostRecentSeason()
      const rankings = await teamSeasonRankingsService.getGlobalRankingWithPositionChanges(season)

      if (rankings.length > 0) {
        return rankings
      }

      const computed = await hybridRankingService.getGeneralRanking(season)
      return computed.map((entry) => ({
        team_id: entry.team_id,
        points: entry.total_points || 0,
      }))
    },
  })

  // Puntos históricos: suma en cliente desde team_season_points (no hay columna precalculada).
  // Misma lógica que la pestaña "Ranking histórico" del ranking general.
  const { data: historicalPointsByTeamId } = useQuery({
    queryKey: ['teams-historical-points'],
    queryFn: async () => {
      if (!supabase) return new Map<string, number>()

      const pointColumns = ALL_RANKING_SURFACES.map((surface) => `${surface}_points`).join(', ')
      const { data, error: pointsError } = await supabase.from('team_season_points').select(`team_id, ${pointColumns}`)

      if (pointsError) throw pointsError

      const map = new Map<string, number>()
      data?.forEach((row) => {
        const seasonTotal = sumHistoricalPointsFromRow(row as Record<string, unknown>)
        if (seasonTotal <= 0) return
        map.set(row.team_id, (map.get(row.team_id) || 0) + seasonTotal)
      })
      return map
    },
    staleTime: 10 * 60 * 1000,
  })

  const generalPointsByTeamId = useMemo(() => {
    const map = new Map<string, number>()
    generalRankingPoints?.forEach((entry) => {
      map.set(entry.team_id, entry.points || 0)
    })
    return map
  }, [generalRankingPoints])

  const teams = teamsData?.data || []
  const totalClubs = statsData?.totalClubs ?? teams.filter((team) => !team.isFilial).length

  const getTeamTotalPoints = useCallback(
    (team: { id: string }) => {
      return generalPointsByTeamId.get(team.id) ?? 0
    },
    [generalPointsByTeamId]
  )

  const getTeamHistoricalPoints = useCallback(
    (team: { id: string }) => {
      return historicalPointsByTeamId?.get(team.id) ?? 0
    },
    [historicalPointsByTeamId]
  )

  const filteredAndSortedTeams = useMemo(() => {
    const nameQuery = teamSearch.toLowerCase().trim()
    const locationQuery = locationSearch.toLowerCase().trim()

    const filtered = teams.filter((team) => {
      const modalityNames = getTeamModalityNameEntries(team, team.name).map((entry) => entry.name.toLowerCase())
      const matchesName =
        !nameQuery ||
        team.name.toLowerCase().includes(nameQuery) ||
        modalityNames.some((name) => name.includes(nameQuery))
      const matchesLocation = !locationQuery || (team.location || '').toLowerCase().includes(locationQuery)
      const matchesRegion = !selectedRegion || team.region?.id === selectedRegion
      return matchesName && matchesLocation && matchesRegion
    })

    filtered.sort((a, b) => {
      if (sortField === 'points' || sortField === 'historicalPoints') {
        const aPoints = sortField === 'points' ? getTeamTotalPoints(a) : getTeamHistoricalPoints(a)
        const bPoints = sortField === 'points' ? getTeamTotalPoints(b) : getTeamHistoricalPoints(b)
        return sortDirection === 'asc' ? aPoints - bPoints : bPoints - aPoints
      }

      let aValue = ''
      let bValue = ''
      if (sortField === 'region') {
        aValue = a.region?.name || ''
        bValue = b.region?.name || ''
      } else if (sortField === 'location') {
        aValue = a.location || ''
        bValue = b.location || ''
      } else {
        aValue = a.name || ''
        bValue = b.name || ''
      }

      const comparison = aValue.localeCompare(bValue, 'es', { sensitivity: 'base' })
      return sortDirection === 'asc' ? comparison : -comparison
    })

    return filtered
  }, [
    teams,
    teamSearch,
    locationSearch,
    selectedRegion,
    sortField,
    sortDirection,
    getTeamTotalPoints,
    getTeamHistoricalPoints,
  ])

  const totalPages = Math.ceil(filteredAndSortedTeams.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedTeams = filteredAndSortedTeams.slice(startIndex, startIndex + itemsPerPage)

  const hasActiveFilters = teamSearch !== '' || locationSearch !== '' || selectedRegion !== ''

  const aplicarOrden = (campo: SortField, direccion: SortDirection) =>
    escribirUrl({
      orden: campo === ORDEN_POR_DEFECTO ? null : campo,
      dir: direccion === DIRECCION_POR_DEFECTO ? null : direccion,
    })

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      aplicarOrden(field, sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      aplicarOrden(field, field === 'points' || field === 'historicalPoints' ? 'desc' : 'asc')
    }
  }

  const getSortState = (field: SortField): 'inactive' | 'asc' | 'desc' => {
    if (sortField !== field) return 'inactive'
    return sortDirection
  }

  const clearFilters = useCallback(() => {
    escribirUrl({
      q: null,
      ubicacion: null,
      region: null,
      pagina: null,
    })
    setTeamSearch('')
    setLocationSearch('')
  }, [escribirUrl, setTeamSearch, setLocationSearch])

  if (error) {
    return (
      <PageContainer>
        <PageHeader title="Equipos" breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Equipos' }]} />} />
        <div className="rounded-card border border-line/70 bg-surface">
          <ErrorState
            title="Error al cargar los equipos"
            description="No se pudieron cargar los equipos. Comprueba tu conexión e inténtalo de nuevo."
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        </div>
      </PageContainer>
    )
  }

  const sortValue = `${sortField}:${sortDirection}`
  const sortInList = SORT_OPTIONS.some((o) => o.value === sortValue)

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Clubes y filiales"
        title="Equipos"
        subtitle="Descubre todos los equipos participantes en el ranking FEDV"
        breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Equipos' }]} />}
        statsBar={
          <PageHeroStatsBar
            isLoading={statsLoading}
            items={[
              {
                icon: UsersRound,
                label: 'Total equipos',
                value: statsData?.totalTeams || teams.length,
              },
              {
                icon: Shield,
                label: 'Total clubes',
                value: totalClubs,
              },
              {
                icon: MapPin,
                label: 'Regiones',
                value: statsData?.totalRegions || regionsData?.data?.length || 0,
              },
              {
                icon: Trophy,
                label: 'Total campeonatos',
                value: statsData?.totalTournaments || 0,
              },
            ]}
          />
        }
      />

      {/* Una sola barra para buscar, filtrar y ordenar, igual en tabla y en tarjetas. */}
      <FilterBar label="Filtrar equipos">
        <SearchField
          id="buscar-equipo"
          value={teamSearch}
          onChange={setTeamSearch}
          placeholder="Buscar equipo…"
          label="Buscar equipo por nombre"
          className="sm:basis-full lg:basis-auto"
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-1 lg:flex-none">
          <FilterSelect
            id="filtrar-region"
            label="Filtrar por región"
            value={selectedRegion}
            onChange={setSelectedRegion}
            active={!!selectedRegion}
            className="sm:w-48"
          >
            <option value="">Todas las regiones</option>
            {(regionsData?.data || []).map((region: { id: string; name: string }) => (
              <option key={region.id} value={region.id}>
                {region.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            id="ordenar-equipos"
            label="Ordenar equipos"
            value={sortValue}
            onChange={(v) => {
              const [campo, direccion] = v.split(':') as [SortField, SortDirection]
              aplicarOrden(campo, direccion)
            }}
            className="sm:w-56"
          >
            {!sortInList && <option value={sortValue}>Orden de la tabla</option>}
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </FilterSelect>
        </div>
        <SearchField
          id="buscar-ubicacion"
          value={locationSearch}
          onChange={setLocationSearch}
          placeholder="Ubicación…"
          label="Buscar por ubicación"
          className="sm:max-w-[13rem] lg:max-w-[12rem]"
        />
      </FilterBar>

      <ResultsLine
        count={isLoading ? undefined : filteredAndSortedTeams.length}
        singular="equipo encontrado"
        plural="equipos encontrados"
        onClear={hasActiveFilters ? clearFilters : undefined}
      >
        {!isLoading && filteredAndSortedTeams.length > 0 && (
          <SegmentedControl
            ariaLabel="Vista"
            size="sm"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                value: 'table',
                label: <span className="sr-only sm:not-sr-only">Tabla</span>,
                icon: Table2,
                ariaLabel: 'Vista de tabla',
              },
              {
                value: 'cards',
                label: <span className="sr-only sm:not-sr-only">Tarjetas</span>,
                icon: LayoutGrid,
                ariaLabel: 'Vista de tarjetas',
              },
            ]}
          />
        )}
      </ResultsLine>

      {isLoading ? (
        viewMode === 'table' ? (
          <TableSkeleton rows={10} columns={5} />
        ) : (
          <CardSkeleton count={10} />
        )
      ) : filteredAndSortedTeams.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={hasActiveFilters ? 'No se encontraron equipos' : 'No hay equipos disponibles'}
          description={
            hasActiveFilters
              ? 'Intenta ajustar tus filtros de búsqueda para encontrar más resultados.'
              : 'Aún no hay equipos registrados en el sistema.'
          }
          action={hasActiveFilters ? { label: 'Limpiar filtros', onClick: clearFilters } : undefined}
        />
      ) : (
        <>
          {viewMode === 'table' ? (
            <DataTable
              caption="Listado de equipos"
              darkHeader={false}
              className="rounded-card border-line/70 shadow-raised"
            >
              <thead className="border-b border-line bg-surface-muted/60">
                <tr>
                  <TableColumnFilter
                    label="Equipo"
                    sortIcon={getSortState('name')}
                    onSort={() => handleSort('name')}
                    active={!!teamSearch}
                  />
                  <TableColumnFilter
                    label="Región"
                    sortIcon={getSortState('region')}
                    onSort={() => handleSort('region')}
                    active={!!selectedRegion}
                  />
                  <TableColumnFilter
                    label="Ubicación"
                    sortIcon={getSortState('location')}
                    onSort={() => handleSort('location')}
                    active={!!locationSearch}
                  />
                  <TableColumnFilter
                    label="Puntos ranking general"
                    sortIcon={getSortState('points')}
                    onSort={() => handleSort('points')}
                    tooltip={POINTS_TOOLTIP}
                    className="text-right [&>span]:justify-end"
                  />
                  <TableColumnFilter
                    label="Puntos históricos"
                    sortIcon={getSortState('historicalPoints')}
                    onSort={() => handleSort('historicalPoints')}
                    tooltip={HISTORICAL_TOOLTIP}
                    className="text-right [&>span]:justify-end"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70 bg-surface">
                {paginatedTeams.map((team) => (
                  // La fila entera responde al clic; para teclado y lectores, el
                  // destino es el enlace del nombre (sin controles anidados).
                  <tr
                    key={team.id}
                    className="group cursor-pointer transition-colors duration-150 hover:bg-surface-muted/60 focus-within:bg-brand-subtle/50"
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('a')) return
                      navigate(getTeamPublicUrl(team))
                    }}
                  >
                    <td className="whitespace-nowrap px-4 py-3.5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <TeamLogo logo={team.logo} name={team.name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={getTeamPublicUrl(team)}
                            className="font-semibold text-content transition-colors group-hover:text-link focus:outline-none focus-visible:underline"
                          >
                            {team.name}
                          </Link>
                          <TeamModalityNames team={team} />
                          {team.isFilial && (
                            <span className="badge mt-1 bg-brand-subtle text-brand-strong">Equipo filial</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm text-content-muted sm:px-6">
                      {team.region?.name || 'Sin región'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-sm text-content-muted sm:px-6">
                      {team.location || '—'}
                    </td>
                    <td className="num whitespace-nowrap px-4 py-3.5 text-right font-display text-sm font-semibold text-content sm:px-6">
                      {formatPoints(getTeamTotalPoints(team), 1)}
                    </td>
                    <td className="num whitespace-nowrap px-4 py-3.5 text-right text-sm text-content-muted sm:px-6">
                      {formatPoints(getTeamHistoricalPoints(team), 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
              {paginatedTeams.map((team) => (
                <li key={team.id} data-reveal>
                  <Link
                    to={getTeamPublicUrl(team)}
                    className="group flex h-full flex-col rounded-card border border-line/70 bg-surface p-4 shadow-raised transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 sm:p-5"
                  >
                    <div className="flex items-start gap-4">
                      <TeamLogo logo={team.logo} name={team.name} size="lg" />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-display text-lg font-bold tracking-tight text-content transition-colors group-hover:text-link">
                          {team.name}
                        </h3>
                        <TeamModalityNames team={team} />
                        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-content-muted">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-content-subtle" aria-hidden="true" />
                          <span className="truncate">
                            {team.region?.name || 'Sin región'}
                            {team.location && <span className="text-content-subtle"> · {team.location}</span>}
                          </span>
                        </p>
                        {team.isFilial && (
                          <span className="badge mt-2 bg-brand-subtle text-brand-strong">Equipo filial</span>
                        )}
                      </div>
                      <ArrowRight
                        className="mt-1 h-4 w-4 shrink-0 text-content-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-link"
                        aria-hidden="true"
                      />
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line/70 ring-1 ring-line/70">
                      <div className="bg-surface-muted/60 px-3 py-2.5">
                        <dt className="text-[0.6875rem] font-medium uppercase tracking-wider text-content-subtle">
                          Ranking general
                        </dt>
                        <dd className="num mt-0.5 font-display text-base font-bold text-content">
                          {formatPoints(getTeamTotalPoints(team), 1)}{' '}
                          <span className="text-xs font-medium text-content-subtle">pts</span>
                        </dd>
                      </div>
                      <div className="bg-surface-muted/60 px-3 py-2.5">
                        <dt className="text-[0.6875rem] font-medium uppercase tracking-wider text-content-subtle">
                          Históricos
                        </dt>
                        <dd className="num mt-0.5 font-display text-base font-bold text-content-muted">
                          {formatPoints(getTeamHistoricalPoints(team), 1)}{' '}
                          <span className="text-xs font-medium text-content-subtle">pts</span>
                        </dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredAndSortedTeams.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={cambiarPorPagina}
              />
            </div>
          )}
        </>
      )}
    </PageContainer>
  )
}

export default TeamsPage
