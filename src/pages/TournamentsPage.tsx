import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Calendar, Trophy, MapPin, UsersRound, BarChart3, ChevronRight } from 'lucide-react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import PageHeroStatsBar from '@/components/layout/PageHeroStatsBar'
import EmptyState from '@/components/ui/EmptyState'
import ErrorState from '@/components/ui/ErrorState'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import { SurfaceBadge, TypeBadge } from '@/components/ui/Badges'
import { FilterBar, FilterSelect, ResultsLine, SearchField } from '@/components/ui/FilterBar'
import DataTable from '@/components/ui/DataTable'
import TableSkeleton from '@/components/ui/TableSkeleton'
import TableColumnFilter from '@/components/ui/TableColumnFilter'
import TournamentCategoryIcon from '@/components/ui/TournamentCategoryIcon'
import { tournamentsService, getTournamentPublicUrl } from '@/services/apiService'
import { supabase } from '@/services/supabaseService'
import { fetchAllRows } from '@/utils/fetchAllRows'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useUrlState, useUrlDebouncedState, useUrlBatch } from '@/hooks/useUrlState'

type SortField = 'name' | 'year' | 'type' | 'surface' | 'category' | 'region'
type SortDirection = 'asc' | 'desc'

/** No se escriben en la URL, para no ensuciarla con lo que nadie ha cambiado. */
const ORDEN_POR_DEFECTO: SortField = 'year'
const DIRECCION_POR_DEFECTO: SortDirection = 'desc'


const TournamentsPage = () => {
  usePageMeta({ title: 'Campeonatos', description: 'Calendario y resultados de los campeonatos de ultimate frisbee disputados en España.' })

  const navigate = useNavigate()

  // Los filtros viven en la URL: así la vista se puede compartir y sobrevive
  // a entrar en un torneo y volver atrás, que en móvil es el recorrido normal.
  const [searchTerm, setSearchTerm] = useUrlDebouncedState('q')
  const [selectedType, setSelectedType] = useUrlState<string>('tipo', '')
  const [selectedYear, setSelectedYear] = useUrlState<string>('anio', '')
  const [selectedSurface, setSelectedSurface] = useUrlState<string>('superficie', '')
  const [selectedCategory, setSelectedCategory] = useUrlState<string>('categoria', '')
  const [selectedRegion, setSelectedRegion] = useUrlState<string>('region', '')
  const [sortField] = useUrlState<SortField>('orden', ORDEN_POR_DEFECTO)
  const [sortDirection] = useUrlState<SortDirection>('dir', DIRECCION_POR_DEFECTO)
  const escribirUrl = useUrlBatch()

  const { data: tournamentsData, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['tournaments'],
    queryFn: () => tournamentsService.getAll(),
  })

  const { data: positionsStats, isLoading: isLoadingPositionsStats } = useQuery({
    queryKey: ['tournaments-positions-stats'],
    queryFn: async () => {
      if (!supabase) return { competingTeams: 0, totalPoints: 0 }
      const rows = await fetchAllRows<{ teamId: string; points: number }>((from, to) =>
        supabase
          .from('positions')
          .select('id, teamId, points')
          .order('id', { ascending: true })
          .range(from, to)
      )
      return {
        competingTeams: new Set(rows.map((row) => row.teamId).filter(Boolean)).size,
        totalPoints: rows.reduce((sum, row) => sum + (Number(row.points) || 0), 0),
      }
    },
    staleTime: 10 * 60 * 1000,
  })

  const competingTeamsCount = positionsStats?.competingTeams ?? 0
  const totalPointsAwarded = positionsStats?.totalPoints ?? 0

  const allTournaments = tournamentsData?.data || []

  const formatSeason = (year: number) => {
    const nextYear = (year + 1).toString().slice(-2)
    return `${year}-${nextYear}`
  }

  const filteredTournaments = allTournaments.filter(tournament => {
    const matchesSearch = tournament.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = !selectedType || tournament.type === selectedType
    const matchesYear = !selectedYear || tournament.year.toString() === selectedYear
    const matchesSurface = !selectedSurface || tournament.surface === selectedSurface
    const matchesCategory = !selectedCategory || tournament.category === selectedCategory
    const matchesRegion =
      !selectedRegion ||
      (selectedRegion === '__national__'
        ? !tournament.regionId && !tournament.region?.name
        : tournament.regionId === selectedRegion)
    return matchesSearch && matchesType && matchesYear && matchesSurface && matchesCategory && matchesRegion
  })

  const sortedTournaments = [...filteredTournaments].sort((a, b) => {
    let aValue: string | number
    let bValue: string | number

    switch (sortField) {
      case 'name':
        aValue = a.name.toLowerCase()
        bValue = b.name.toLowerCase()
        break
      case 'year':
        aValue = a.year
        bValue = b.year
        break
      case 'type':
        aValue = a.type
        bValue = b.type
        break
      case 'surface':
        aValue = a.surface
        bValue = b.surface
        break
      case 'category':
        aValue = a.category || ''
        bValue = b.category || ''
        break
      case 'region':
        aValue = a.region?.name || ''
        bValue = b.region?.name || ''
        break
      default:
        return 0
    }

    if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1
    if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1
    return 0
  })

  const types = Array.from(new Set(allTournaments.map(t => t.type))).filter(Boolean).sort()
  const years = Array.from(new Set(allTournaments.map(t => t.year))).filter(Boolean).sort((a, b) => b - a)
  const surfaces = Array.from(new Set(allTournaments.map(t => t.surface))).filter(Boolean).sort()
  const categories = Array.from(new Set(allTournaments.map(t => t.category))).filter(Boolean).sort()

  const regionOptions = Array.from(
    allTournaments.reduce((map, tournament) => {
      if (tournament.regionId && tournament.region?.name) {
        map.set(tournament.regionId, tournament.region.name)
      }
      return map
    }, new Map<string, string>())
  )
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const hasNationalTournaments = allTournaments.some(t => !t.regionId && !t.region?.name)

  const totalTournaments = allTournaments.length
  const totalSeasons = years.length

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'CE1': return 'CE1'
      case 'CE2': return 'CE2'
      case 'REGIONAL': return 'Regional'
      default: return type
    }
  }

  const getSurfaceLabel = (surface: string) => {
    switch (surface) {
      case 'GRASS': return 'Césped'
      case 'BEACH': return 'Playa'
      case 'INDOOR': return 'Interior'
      default: return surface
    }
  }

  const getCategoryLabel = (category: string | null | undefined) => {
    if (!category) return '-'
    switch (category.toUpperCase()) {
      case 'OPEN': return 'Open'
      case 'WOMEN': return 'Women'
      case 'MIXED': return 'Mixto'
      default: return category
    }
  }

  const getCombinedIcon = (surface: string, category: string) => (
    <TournamentCategoryIcon
      surface={surface}
      category={category}
      title={`${getSurfaceLabel(surface)} - ${getCategoryLabel(category)}`}
    />
  )

  // Campo y dirección se escriben juntos: dos llamadas seguidas a
  // setSearchParams parten de la misma base y la segunda perdería la primera.
  const aplicarOrden = (campo: SortField, direccion: SortDirection) =>
    escribirUrl({
      orden: campo === ORDEN_POR_DEFECTO ? null : campo,
      dir: direccion === DIRECCION_POR_DEFECTO ? null : direccion,
    })

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      aplicarOrden(field, sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      aplicarOrden(field, 'desc')
    }
  }

  const getSortState = (field: SortField): 'inactive' | 'asc' | 'desc' => {
    if (sortField !== field) return 'inactive'
    return sortDirection
  }

  const activeFiltersCount = [selectedType, selectedYear, selectedSurface, selectedCategory, selectedRegion].filter(Boolean).length
  const hasActiveFilters = activeFiltersCount > 0 || searchTerm.length > 0

  const clearFilters = () => {
    // Una sola escritura, por el mismo motivo que aplicarOrden.
    escribirUrl({
      tipo: null,
      anio: null,
      superficie: null,
      categoria: null,
      region: null,
      q: null,
    })
    setSearchTerm('')
  }

  if (error) {
    return (
      <PageContainer>
        <PageHeader
          title="Campeonatos"
          breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Campeonatos' }]} />}
        />
        <div className="rounded-card border border-line/70 bg-surface">
          <ErrorState title="Error al cargar los campeonatos" onRetry={() => refetch()} retrying={isFetching} />
        </div>
      </PageContainer>
    )
  }

  // Con el orden por temporada (el de siempre) la lista se agrupa por temporada;
  // con cualquier otro orden, agrupar rompería la ordenación elegida.
  const groupBySeason = sortField === 'year'
  const groups: { key: string; label: string | null; items: typeof sortedTournaments }[] = []
  sortedTournaments.forEach((t) => {
    const key = groupBySeason ? String(t.year) : 'all'
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      group = { key, label: groupBySeason ? formatSeason(t.year) : null, items: [] }
      groups.push(group)
    }
    group.items.push(t)
  })

  const tournamentHref = (t: { id: string; slug?: string | null }) => getTournamentPublicUrl(t)

  return (
    <PageContainer>
      <PageHeader
        title="Campeonatos"
        subtitle="Explora y filtra todos los campeonatos del ranking FEDV"
        breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Campeonatos' }]} />}
        statsBar={
          <PageHeroStatsBar
            isLoading={isLoading || isLoadingPositionsStats}
            items={[
              {
                icon: Trophy,
                label: 'Campeonatos',
                value: totalTournaments,
              },
              {
                icon: UsersRound,
                label: 'Equipos',
                value: competingTeamsCount,
              },
              {
                icon: Calendar,
                label: 'Temporadas',
                value: totalSeasons,
              },
              {
                icon: BarChart3,
                label: 'Puntos repartidos',
                value: totalPointsAwarded,
              },
            ]}
          />
        }
      />

      <FilterBar label="Filtrar campeonatos" className="lg:flex-wrap xl:flex-nowrap">
        <SearchField
          id="buscar-campeonato"
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Buscar campeonato…"
          label="Buscar campeonato por nombre"
          className="sm:basis-full xl:basis-auto"
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-1 sm:flex-wrap xl:flex-none xl:flex-nowrap">
          <FilterSelect id="f-temporada" label="Temporada" value={selectedYear} onChange={setSelectedYear} active={!!selectedYear} className="sm:min-w-[9rem] sm:flex-1 xl:flex-none">
            <option value="">Temporada</option>
            {years.map((year) => (
              <option key={year} value={year.toString()}>
                {formatSeason(year)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-tipo" label="Tipo" value={selectedType} onChange={setSelectedType} active={!!selectedType} className="sm:min-w-[8rem] sm:flex-1 xl:flex-none">
            <option value="">Tipo</option>
            {types.map((type) => (
              <option key={type} value={type}>
                {getTypeLabel(type)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-superficie" label="Superficie" value={selectedSurface} onChange={setSelectedSurface} active={!!selectedSurface} className="sm:min-w-[9rem] sm:flex-1 xl:flex-none">
            <option value="">Superficie</option>
            {surfaces.map((surface) => (
              <option key={surface} value={surface}>
                {getSurfaceLabel(surface)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-categoria" label="Categoría" value={selectedCategory} onChange={setSelectedCategory} active={!!selectedCategory} className="sm:min-w-[9rem] sm:flex-1 xl:flex-none">
            <option value="">Categoría</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {getCategoryLabel(category)}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="f-region" label="Región" value={selectedRegion} onChange={setSelectedRegion} active={!!selectedRegion} className="col-span-2 sm:col-span-1 sm:min-w-[9rem] sm:flex-1 xl:flex-none">
            <option value="">Región</option>
            {hasNationalTournaments && <option value="__national__">Nacional</option>}
            {regionOptions.map((region) => (
              <option key={region.id} value={region.id}>
                {region.name}
              </option>
            ))}
          </FilterSelect>
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} columns={6} showLeadingAvatar />
      ) : sortedTournaments.length === 0 && !hasActiveFilters ? (
        <EmptyState
          icon={Trophy}
          title="No se encontraron campeonatos"
          description="Aún no hay campeonatos registrados en el sistema."
        />
      ) : (
        <>
          <ResultsLine
            count={sortedTournaments.length}
            singular="campeonato encontrado"
            plural="campeonatos encontrados"
            onClear={hasActiveFilters ? clearFilters : undefined}
          />

          {sortedTournaments.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="Sin resultados"
              description="No hay campeonatos que coincidan con los filtros aplicados."
              action={{ label: 'Limpiar filtros', onClick: clearFilters }}
            />
          ) : (
            <>
              {/* Escritorio: tabla agrupada por temporada */}
              <div className="hidden md:block">
                <DataTable caption="Listado de campeonatos" darkHeader={false} className="rounded-card border-line/70 shadow-raised">
                  <thead className="border-b border-line bg-surface-muted/60">
                    <tr>
                      <TableColumnFilter label="Campeonato" sortIcon={getSortState('name')} onSort={() => handleSort('name')} active={!!searchTerm} />
                      <TableColumnFilter label="Temporada" sortIcon={getSortState('year')} onSort={() => handleSort('year')} active={!!selectedYear} />
                      <TableColumnFilter label="Tipo" sortIcon={getSortState('type')} onSort={() => handleSort('type')} active={!!selectedType} />
                      <TableColumnFilter label="Superficie" sortIcon={getSortState('surface')} onSort={() => handleSort('surface')} active={!!selectedSurface} />
                      <TableColumnFilter label="Categoría" sortIcon={getSortState('category')} onSort={() => handleSort('category')} active={!!selectedCategory} />
                      <TableColumnFilter label="Región" sortIcon={getSortState('region')} onSort={() => handleSort('region')} active={!!selectedRegion} />
                    </tr>
                  </thead>
                  {groups.map((group) => (
                    <tbody key={group.key} className="divide-y divide-line/70 bg-surface">
                      {group.label && (
                        <tr className="bg-surface-muted/40">
                          <th colSpan={6} scope="colgroup" className="px-4 py-2 text-left sm:px-6">
                            <span className="eyebrow text-content-muted">Temporada {group.label}</span>
                            <span className="ml-2 text-xs text-content-subtle">· {group.items.length}</span>
                          </th>
                        </tr>
                      )}
                      {group.items.map((tournament) => (
                        <tr
                          key={tournament.id}
                          className="group cursor-pointer transition-colors hover:bg-surface-muted/60 focus-within:bg-brand-subtle/50"
                          onClick={(e) => {
                            if ((e.target as HTMLElement).closest('a')) return
                            navigate(tournamentHref(tournament))
                          }}
                        >
                          <td className="px-4 py-3.5 sm:px-6">
                            <div className="flex items-center gap-3">
                              {getCombinedIcon(tournament.surface, tournament.category)}
                              <Link
                                to={tournamentHref(tournament)}
                                className="font-semibold text-content transition-colors group-hover:text-link focus:outline-none focus-visible:underline"
                              >
                                {tournament.name}
                              </Link>
                            </div>
                          </td>
                          <td className="num whitespace-nowrap px-4 py-3.5 text-sm text-content-muted sm:px-6">
                            {formatSeason(tournament.year)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-6">
                            <TypeBadge type={tournament.type} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 sm:px-6">
                            <SurfaceBadge surface={tournament.surface} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm text-content-muted sm:px-6">
                            {tournament.category ? getCategoryLabel(tournament.category) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-sm text-content-muted sm:px-6">
                            {tournament.region ? (
                              <span className="inline-flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-content-subtle" aria-hidden="true" />
                                {tournament.region.name}
                              </span>
                            ) : (
                              <span className="text-content-subtle">Nacional</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </DataTable>
              </div>

              {/* Móvil: tarjetas agrupadas */}
              <div className="space-y-6 md:hidden">
                {groups.map((group) => (
                  <section key={group.key} aria-label={group.label ? `Temporada ${group.label}` : undefined}>
                    {group.label && (
                      <h2 className="sticky top-[4.75rem] z-10 -mx-4 mb-2 bg-canvas/90 px-4 py-2 backdrop-blur">
                        <span className="eyebrow text-content-muted">Temporada {group.label}</span>
                        <span className="ml-2 text-xs text-content-subtle">· {group.items.length}</span>
                      </h2>
                    )}
                    <ul className="space-y-2.5">
                      {group.items.map((tournament) => (
                        <li key={tournament.id}>
                          <Link
                            to={tournamentHref(tournament)}
                            className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface p-4 shadow-raised transition-colors active:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                          >
                            {getCombinedIcon(tournament.surface, tournament.category)}
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold leading-snug text-content">{tournament.name}</p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-content-subtle">
                                <TypeBadge type={tournament.type} />
                                <SurfaceBadge surface={tournament.surface} />
                                {tournament.category && <span>{getCategoryLabel(tournament.category)}</span>}
                                <span aria-hidden="true">·</span>
                                <span>{tournament.region?.name || 'Nacional'}</span>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-content-subtle" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </PageContainer>
  )
}

export default TournamentsPage
