import React, { useState, useEffect, useRef } from 'react'
import { useParams, Link, useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { UsersRound, MapPin, Trophy, Calendar, TrendingUp, BarChart3, Mail, Award, Target, History, Sun, Leaf, UserRound, ArrowUpRight } from 'lucide-react'
import { teamDetailService, TeamDetailData, TeamStatistics, prefetchTeamDetail } from '@/services/teamDetailService'
import { teamsService, tournamentsService, getTeamPublicUrl } from '@/services/apiService'
import PageHeroShell from '@/components/layout/PageHeroShell'
import PageHeroStatsBar from '@/components/layout/PageHeroStatsBar'
import TeamLogo from '@/components/ui/TeamLogo'
import GeneralRankingChart from '@/components/charts/GeneralRankingChart'
import TeamRankingRadarChart from '@/components/charts/TeamRankingRadarChart'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import EmptyState from '@/components/ui/EmptyState'
import Tabs, { TabItem } from '@/components/ui/Tabs'
import StickyHeader from '@/components/ui/StickyHeader'
import ShareButton from '@/components/ui/ShareButton'
import TournamentTable from '@/components/ui/TournamentTable'
import DetailHeaderSkeleton from '@/components/ui/DetailHeaderSkeleton'
import TabsSkeleton from '@/components/ui/TabsSkeleton'
import TableSkeleton from '@/components/ui/TableSkeleton'
import AnimatedPoints from '@/components/ui/AnimatedPoints'
import ErrorState from '@/components/ui/ErrorState'
import Combobox from '@/components/ui/Combobox'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Tooltip from '@/components/ui/Tooltip'
import { PositionMark, SurfaceBadge } from '@/components/ui/Badges'
import ChangeIndicator from '@/components/ranking/ChangeIndicator'
import { formatBestGlobalPositionWhen, formatPoints } from '@/utils/rankingCalculations'
import { resolveSiteBaseUrl, usePageMeta } from '@/hooks/usePageMeta'
import { resolveOgImageUrl } from '@/utils/socialMeta'
import { useUrlState, useUrlBatch } from '@/hooks/useUrlState'
import { buildTeamPageDescription, buildTeamPageTitle } from '@/utils/seoTitles'
import JsonLd from '@/components/seo/JsonLd'
import { buildBreadcrumbListSchema, buildSportsTeamSchema } from '@/utils/structuredData'

const renderHistoricalGlobalPositionValue = (
  position: number,
  season?: string,
  date?: string,
  whenClassName = 'text-xs text-content-subtle ml-1'
) => {
  if (position <= 0) return 'N/A'

  const when = formatBestGlobalPositionWhen(season, date)

  return (
    <>
      {position}º
      {when ? <span className={whenClassName}>{when}</span> : null}
    </>
  )
}

const renderBestHistoricalPositionValue = (
  statistics: Pick<TeamStatistics, 'bestPosition' | 'bestPositionSeason' | 'bestPositionDate'>,
  whenClassName = 'text-xs text-content-subtle ml-1'
) =>
  renderHistoricalGlobalPositionValue(
    statistics.bestPosition,
    statistics.bestPositionSeason,
    statistics.bestPositionDate,
    whenClassName
  )

const renderWorstHistoricalPositionValue = (
  statistics: Pick<TeamStatistics, 'worstPosition' | 'worstPositionSeason' | 'worstPositionDate'>,
  whenClassName = 'text-xs text-content-subtle ml-1'
) =>
  renderHistoricalGlobalPositionValue(
    statistics.worstPosition,
    statistics.worstPositionSeason,
    statistics.worstPositionDate,
    whenClassName
  )

/** Un ?tab= desconocido dejaba la página sin ninguna pestaña seleccionada, es
 *  decir, en blanco. Con la pestaña en la URL eso es un enlace compartible. */
const PESTANAS_VALIDAS = ['overview', 'rankings', 'tournaments', 'evolution'] as const
type PestanaEquipo = typeof PESTANAS_VALIDAS[number]

/** Progresión, Histórico y Temporadas viven ahora dentro de "Evolución". */
const VISTAS_EVOLUCION = ['progresion', 'historico', 'temporadas'] as const
type VistaEvolucion = typeof VISTAS_EVOLUCION[number]

/** Los enlaces antiguos (?tab=history|historico|seasons) siguen funcionando. */
const PESTANAS_LEGADAS: Record<string, VistaEvolucion> = {
  history: 'progresion',
  historico: 'historico',
  seasons: 'temporadas',
}

const cardClass = 'rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-6'
const cardTitleClass = 'mb-4 font-display text-lg font-bold tracking-tight text-content'

interface TeamRedirectState {
  resolvedTeamId?: string
  canonicalSlug?: string
}

const TeamDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [isLoading, setIsLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [teamData, setTeamData] = useState<TeamDetailData | null>(null)
  const [relatedTeams, setRelatedTeams] = useState<any[]>([])

  // El nombre llega de forma asíncrona, así que el hook se llama siempre y
  // el título queda en el genérico mientras no haya dato.
  const isNotFound = !isLoading && !teamData && !loadFailed

  usePageMeta({
    title: teamData?.team
      ? buildTeamPageTitle({
          name: teamData.team.name,
          location: teamData.team.location,
          regionName: teamData.team.region?.name,
        })
      : isNotFound
        ? 'Equipo no encontrado'
        : undefined,
    description: teamData?.team
      ? buildTeamPageDescription({
          name: teamData.team.name,
          location: teamData.team.location,
          regionName: teamData.team.region?.name,
        })
      : undefined,
    robots: isNotFound ? 'noindex' : undefined,
    ogImage: teamData?.team
      ? resolveOgImageUrl({ logo: teamData.team.logo }, resolveSiteBaseUrl())
      : undefined,
  })

  // Derivado de la URL, sin estado espejo: antes activeTab y la query se
  // actualizaban por separado y sin resincronizar, así que el botón atrás
  // cambiaba la URL y la pestaña visible se quedaba donde estaba.
  const [tabEnUrl] = useUrlState<string>('tab', 'overview')
  const [vistaEnUrl] = useUrlState<string>('vista', 'progresion')
  const escribirUrl = useUrlBatch()
  const vistaLegada = PESTANAS_LEGADAS[tabEnUrl]
  const activeTab: PestanaEquipo = vistaLegada
    ? 'evolution'
    : PESTANAS_VALIDAS.includes(tabEnUrl as PestanaEquipo)
      ? (tabEnUrl as PestanaEquipo)
      : 'overview'
  const evolutionView: VistaEvolucion =
    vistaLegada ??
    (VISTAS_EVOLUCION.includes(vistaEnUrl as VistaEvolucion) ? (vistaEnUrl as VistaEvolucion) : 'progresion')
  const [chartMetric, setChartMetric] = useState<'position' | 'points'>('position')
  const [compareWithTeamId, setCompareWithTeamId] = useState<string>('')
  const loadIdRef = useRef(0)

  const { data: teamsResponse } = useQuery({
    queryKey: ['teams-list-all'],
    queryFn: () => teamsService.getAll({})
  })
  const allTeams = teamsResponse?.data ?? []

  const { data: historicoTournamentsData } = useQuery({
    queryKey: ['historico-tournaments'],
    queryFn: async () => {
      const res = await tournamentsService.getForHistorico()
      if (!res.success || !res.data) return []
      return res.data as Array<{ id: string; year: number; surface: string; modality: string; type: string; teamCount: number }>
    }
  })
  const historicoTournaments = historicoTournamentsData ?? []

  useEffect(() => {
    setTeamData(null)
    setRelatedTeams([])
    setLoadFailed(false)
    setIsLoading(true)
    loadTeamData()
  }, [slug])

  const loadTeamData = async () => {
    if (!slug) {
      console.warn('[TeamDetailPage] No se proporcionó slug de equipo')
      setIsLoading(false)
      return
    }

    const loadId = ++loadIdRef.current
    let redirected = false

    setIsLoading(true)

    try {
      const redirectState = location.state as TeamRedirectState | null
      let teamId: string

      if (
        redirectState?.resolvedTeamId &&
        redirectState.canonicalSlug === slug
      ) {
        teamId = redirectState.resolvedTeamId
        const qs = searchParams.toString()
        navigate(`${location.pathname}${qs ? `?${qs}` : ''}`, { replace: true, state: null })
      } else {
        const teamRef = await teamsService.resolveTeam(slug)

        if (loadId !== loadIdRef.current) return

        if (teamRef.slug && teamRef.slug !== slug) {
          const qs = searchParams.toString()
          const target = `/equipos/${teamRef.slug}${qs ? `?${qs}` : ''}`
          redirected = true
          prefetchTeamDetail(teamRef.id)
          navigate(target, {
            replace: true,
            state: { resolvedTeamId: teamRef.id, canonicalSlug: teamRef.slug },
          })
          return
        }

        teamId = teamRef.id
      }

      const data = await prefetchTeamDetail(teamId)

      if (loadId !== loadIdRef.current) return

      setTeamData(data)

      try {
        const related = await teamDetailService.getRelatedTeams(teamId)
        setRelatedTeams(related)
      } catch (relatedError) {
        console.warn('[TeamDetailPage] Error al cargar equipos relacionados:', relatedError)
        setRelatedTeams([])
      }
    } catch (error: any) {
      console.error('[TeamDetailPage] Error al cargar datos del equipo:', {
        slug,
        error: error?.message,
        code: error?.code,
        stack: error?.stack
      })

      if (error?.message?.includes('no encontrado') ||
          error?.code === 'PGRST116' ||
          error?.code === 'NOT_FOUND' ||
          error?.message?.includes('NOT_FOUND') ||
          error?.message?.includes('No rows returned')) {
        console.warn(`[TeamDetailPage] Equipo con slug "${slug}" no encontrado`)
        setTeamData(null)
      } else {
        // Un fallo de red no es un "no encontrado": se ofrece reintentar.
        console.error('[TeamDetailPage] Error desconocido al cargar equipo:', error)
        setTeamData(null)
        setLoadFailed(true)
      }
    } finally {
      if (loadId === loadIdRef.current && !redirected) {
        setIsLoading(false)
      }
    }
  }

  const getCategoryLabel = (category: string) => {
    const labels: { [key: string]: string } = {
      'beach_mixed': 'Playa Mixto',
      'beach_open': 'Playa Open',
      'beach_women': 'Playa Women',
      'grass_mixed': 'Césped Mixto',
      'grass_open': 'Césped Open',
      'grass_women': 'Césped Women'
    }
    return labels[category] || category
  }

  const getTournamentTypeLabel = (type: string) => {
    switch (type) {
      case 'CE1': return 'Campeonato España 1ª División'
      case 'CE2': return 'Campeonato España 2ª División'
      case 'REGIONAL': return 'Campeonato Regional'
      case 'INTERNATIONAL': return 'Campeonato internacional'
      default: return type
    }
  }

  const getPositionColor = (position: number) => {
    if (position === 1) return 'bg-gold-subtle text-gold'
    if (position === 2) return 'bg-silver-subtle text-silver'
    if (position === 3) return 'bg-bronze-subtle text-bronze'
    return 'bg-brand-subtle text-brand-strong'
  }

  const getSurfaceIcon = (surface: string) => {
    return surface === 'BEACH'
      ? <Sun className="w-4 h-4 text-playa inline" />
      : <Leaf className="w-4 h-4 text-cesped inline" />
  }

  const getModalityIcon = (modality: string) => {
    switch (modality) {
      case 'OPEN':
        return <UsersRound className="w-4 h-4 text-content-muted inline" />
      case 'WOMEN':
        return <UserRound className="w-4 h-4 text-content-muted inline" />
      case 'MIXED':
        return <UsersRound className="w-4 h-4 text-link inline" />
      default:
        return <UsersRound className="w-4 h-4 text-content-muted inline" />
    }
  }

  const handleTabChange = (tabId: string) => {
    // Escribe conservando el resto de la query, que el objeto literal anterior
    // borraba, y con replace: así el botón atrás saca de la ficha en un toque
    // en lugar de recorrer las pestañas una a una.
    escribirUrl({
      tab: tabId === 'overview' ? null : tabId,
      vista: tabId === 'evolution' && evolutionView !== 'progresion' ? evolutionView : null,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleEvolutionViewChange = (vista: VistaEvolucion) =>
    escribirUrl({ tab: 'evolution', vista: vista === 'progresion' ? null : vista })

  if (isLoading) {
    return (
      <>
        <DetailHeaderSkeleton variant="team" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <TabsSkeleton count={4} />
          <TableSkeleton rows={6} columns={5} showLeadingAvatar />
        </div>
      </>
    )
  }

  if (!teamData) {
    return (
      <div className="page-container pt-[calc(4.75rem+2rem)]">
        <Breadcrumbs items={[{ label: 'Equipos', href: '/equipos' }, { label: loadFailed ? 'Error' : 'No encontrado' }]} />
        <div className="mt-8 rounded-card border border-line/70 bg-surface">
          {loadFailed ? (
            <ErrorState
              title="No hemos podido cargar el equipo"
              description="Puede ser un problema puntual de conexión. Inténtalo de nuevo en unos segundos."
              onRetry={() => {
                setLoadFailed(false)
                setIsLoading(true)
                loadTeamData()
              }}
            />
          ) : (
            <EmptyState
              icon={UsersRound}
              title="Equipo no encontrado"
              description="El equipo que buscas no existe o ha sido eliminado."
              actionLink={{ label: 'Volver a equipos', href: '/equipos' }}
            />
          )}
        </div>
      </div>
    )
  }

  const { team, currentRankings, tournamentResults, rankingHistory, seasonBreakdown, statistics } = teamData

  const compareOptions = allTeams
    .filter((t: { id: string }) => t.id !== team.id)
    .map((t: { id: string; name: string }) => ({ value: t.id, label: t.name }))

  const renderProgresion = () => (
    <div className={cardClass}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">Ver por</p>
          <SegmentedControl<'position' | 'points'>
            ariaLabel="Métrica de la gráfica"
            size="sm"
            value={chartMetric}
            onChange={setChartMetric}
            options={[
              { value: 'position', label: 'Posición' },
              { value: 'points', label: 'Puntos' },
            ]}
          />
        </div>
        <Combobox
          label="Comparar con"
          showLabel
          options={compareOptions}
          value={compareWithTeamId || null}
          onChange={(v) => setCompareWithTeamId(v ?? '')}
          placeholder="Busca un equipo…"
          emptyText="Ningún equipo coincide"
          className="w-full sm:w-72"
        />
      </div>
      {!compareWithTeamId && (
        <p className="mb-4 text-sm text-content-subtle">Selecciona un equipo para comparar su evolución en el ranking.</p>
      )}
      <GeneralRankingChart
        teamId={team.id}
        teamName={team.name}
        height={400}
        showPoints={chartMetric === 'points'}
        useDynamicData={true}
        metric={chartMetric}
        compareWithTeamId={compareWithTeamId || undefined}
        compareWithTeamName={
          compareWithTeamId ? allTeams.find((t: { id: string }) => t.id === compareWithTeamId)?.name : undefined
        }
      />
    </div>
  )

  const renderHistorico = () => (() => {
        const SURFACES = ['BEACH', 'GRASS'] as const
        const MODALITIES = ['MIXED', 'WOMEN', 'OPEN'] as const
        const TYPES = ['CE1', 'CE2', 'REGIONAL'] as const
        const TYPE_LABEL: Record<string, string> = { CE1: '1ª div.', CE2: '2ª div.', REGIONAL: 'Regional' }
        const TYPE_TITLE: Record<string, string> = {
          CE1: 'Campeonato de España, 1ª división',
          CE2: 'Campeonato de España, 2ª división',
          REGIONAL: 'Campeonatos regionales',
        }
        const SURFACE_LABEL: Record<string, string> = { BEACH: 'Playa', GRASS: 'Césped' }
        const MODALITY_LABEL: Record<string, string> = { MIXED: 'Mixto', WOMEN: 'Women', OPEN: 'Open' }
        const formatSeason = (year: number) => `${year}-${String((year + 1) % 100).padStart(2, '0')}`
        const seasons = Array.from(new Set(historicoTournaments.map((t: { year: number }) => t.year))).sort((a, b) => b - a)
        const existingCells = new Set(historicoTournaments.map((t: { year: number; surface: string; modality: string; type: string }) => `${t.year}-${t.surface}-${t.modality}-${t.type}`))
        const teamPositionByCell: Record<string, number> = {}
        tournamentResults.forEach((r: { year: number; surface: string; category: string; type: string; position: number }) => {
          const key = `${r.year}-${r.surface}-${r.category}-${r.type}`
          teamPositionByCell[key] = r.position
        })
        const getCell = (year: number, surface: string, modality: string, type: string): number | '✕' | 'No p.' => {
          const key = `${year}-${surface}-${modality}-${type}`
          if (!existingCells.has(key)) return '✕'
          if (teamPositionByCell[key] == null) return 'No p.'
          return teamPositionByCell[key]
        }
        // Césped no tiene regionales; solo Playa tiene Regs
        const typesForSurface = (surface: string) => surface === 'GRASS' ? (['CE1', 'CE2'] as const) : TYPES
        const rowKeys = SURFACES.flatMap(surface =>
          MODALITIES.flatMap(modality =>
            typesForSurface(surface).map(type => ({ surface, modality, type }))
          )
        )
        return (
          <div className={cardClass}>
            <h3 className={cardTitleClass}>Posición del equipo por campeonato y temporada</h3>
            <div className="overflow-x-auto rounded-2xl border border-line/70">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted/70">
                    <th className="sticky left-0 z-10 w-48 border-r border-line bg-surface-muted px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-content-subtle">Competición</th>
                    {seasons.map((year: number) => (
                      <th key={year} className="num min-w-[4rem] border-r border-line/60 px-3 py-3 text-center text-xs font-semibold text-content-muted last:border-r-0">
                        {formatSeason(year)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {seasons.length === 0 ? (
                    <tr>
                      <td colSpan={seasons.length + 1} className="px-4 py-8 text-center text-content-subtle">No hay datos de campeonatos.</td>
                    </tr>
                  ) : rowKeys.map(({ surface, modality, type }) => (
                    <tr key={`${surface}-${modality}-${type}`} className="group border-b border-line/60 last:border-b-0 hover:bg-surface-muted/50">
                      <td className="sticky left-0 z-10 whitespace-nowrap border-r border-line bg-surface px-4 py-2 font-medium text-content group-hover:bg-surface-muted">
                        {SURFACE_LABEL[surface]} {MODALITY_LABEL[modality]}{' '}
                        <abbr title={TYPE_TITLE[type]} className="ml-1 rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-content-muted no-underline">
                          {TYPE_LABEL[type]}
                        </abbr>
                      </td>
                      {seasons.map((year: number) => {
                        const cell = getCell(year, surface, modality, type)
                        return (
                          <td key={year} className="border-r border-line/60 px-3 py-2 text-center last:border-r-0">
                            {cell === '✕' ? (
                              <span className="text-line-strong" title="El campeonato no se disputó"><span aria-hidden="true">✕</span><span className="sr-only">El campeonato no se disputó</span></span>
                            ) : cell === 'No p.' ? (
                              <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-content-subtle" title="El equipo no participó"><span aria-hidden="true">No p.</span><span className="sr-only">El equipo no participó</span></span>
                            ) : typeof cell === 'number' && cell <= 3 ? (
                              <span className="inline-flex" title={`${cell}º puesto`}>
                                <PositionMark position={cell} size="sm" />
                              </span>
                            ) : (
                              <span className="num font-semibold text-content">{cell}º</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 border-t border-line/70 pt-4">
              <p className="eyebrow mb-3">Leyenda</p>
              <ul className="grid gap-3 text-sm text-content-muted sm:grid-cols-2">
                <li className="flex items-start gap-3">
                  <span className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                    <PositionMark position={1} size="sm" />
                    <PositionMark position={2} size="sm" />
                    <PositionMark position={3} size="sm" />
                  </span>
                  <span><strong className="text-content">Círculo dorado (1), plateado (2) o bronce (3):</strong> medalla (1º, 2º o 3º puesto).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="num flex h-7 min-w-[2.75rem] shrink-0 items-center justify-center font-semibold text-content" aria-hidden="true">4º</span>
                  <span><strong className="text-content">Número (4º en adelante):</strong> posición en la que quedó este equipo en ese campeonato.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 min-w-[2.75rem] shrink-0 items-center justify-center text-line-strong" aria-hidden="true">✕</span>
                  <span><strong className="text-content">✕</strong> (cruz gris): el campeonato no existió o no se disputó en esa temporada.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 min-w-[2.75rem] shrink-0 items-center justify-center" aria-hidden="true">
                    <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[0.6875rem] font-medium text-content-subtle">No p.</span>
                  </span>
                  <span><strong className="text-content">No p.:</strong> el campeonato sí se disputó pero este equipo no participó.</span>
                </li>
                <li className="flex items-start gap-3 sm:col-span-2">
                  <span className="flex h-7 min-w-[2.75rem] shrink-0 items-center justify-center" aria-hidden="true">
                    <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-content-muted">1ª div.</span>
                  </span>
                  <span>
                    <strong className="text-content">1ª div., 2ª div. y Regional:</strong> Campeonato de España de 1ª o 2ª división y campeonatos regionales (solo en playa).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        )
      })()

  const renderTemporadas = () => (
        <div className={cardClass}>
          <h3 className={cardTitleClass}>Desglose por temporadas</h3>
          {seasonBreakdown.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No hay datos de temporadas"
              description="Este equipo aún no tiene datos registrados por temporadas."
            />
          ) : (
            <div className="space-y-4">
              {seasonBreakdown.map((season) => (
                <div key={season.season} className="rounded-2xl border border-line/70 p-4">
                  <div className="mb-3 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
                    <h4 className="num font-display text-base font-bold text-content">{season.season}</h4>
                    <span className="num rounded-full bg-brand-subtle px-3 py-1 text-sm font-semibold text-brand-strong">
                      {formatPoints(season.totalPoints, 1)} puntos totales
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.entries(season.categories).map(([category, data]) => (
                      <div key={category} className="rounded-xl bg-surface-muted/60 p-3 ring-1 ring-inset ring-line/50">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-content-muted">
                            {getCategoryLabel(category)}
                          </span>
                          <span className="text-xs text-content-subtle">
                            {getSurfaceIcon(category.split('_')[0])} {getModalityIcon(category.split('_')[1])}
                          </span>
                        </div>
                        <div className="text-sm text-content-muted">
                          <div>{formatPoints(data.points, 1)} puntos</div>
                          <div>{data.tournaments} campeonatos</div>
                          <div>Mejor: {data.bestPosition}º</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )

  // Preparar tabs
  const tabItems: TabItem[] = [
    {
      id: 'overview',
      label: 'Resumen',
      icon: BarChart3,
      content: (
        <div className="space-y-6">
          {/* Team Info */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className={cardClass}>
              <h3 className={cardTitleClass}>Información del equipo</h3>
              <div className="space-y-3">
                {team.isFilial && (
                  <div className="flex items-center">
                    <UsersRound className="h-4 w-4 text-content-subtle mr-3" />
                    <span className="text-content-muted">Tipo:</span>
                    <span className="ml-2 font-medium">Equipo filial</span>
                  </div>
                )}
                
                {team.location && (
                  <div className="flex items-center">
                    <MapPin className="h-4 w-4 text-content-subtle mr-3" />
                    <span className="text-content-muted">Ubicación:</span>
                    <span className="ml-2 font-medium">{team.location}</span>
                  </div>
                )}
                
                {team.email && (
                  <div className="flex items-center">
                    <Mail className="h-4 w-4 text-content-subtle mr-3" />
                    <span className="text-content-muted">Email:</span>
                    <a href={`mailto:${team.email}`} className="ml-2 font-medium text-link hover:text-brand-strong">
                      {team.email}
                    </a>
                  </div>
                )}
                
                {team.hasDifferentNames && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-content-muted mb-2">Nombres por categoría</h4>
                    <div className="space-y-1 text-sm">
                      {team.nameOpen && <div><span className="text-content-muted">Open:</span> {team.nameOpen}</div>}
                      {team.nameWomen && <div><span className="text-content-muted">Women:</span> {team.nameWomen}</div>}
                      {team.nameMixed && <div><span className="text-content-muted">Mixto:</span> {team.nameMixed}</div>}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={cardClass}>
              <h3 className={cardTitleClass}>Estadísticas detalladas</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-line">
                  <span className="text-sm text-content-muted font-medium">Mejor posición histórica:</span>
                  <span className="text-sm font-semibold text-content">
                    {renderBestHistoricalPositionValue(statistics, 'text-xs text-content-subtle ml-1 font-normal')}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-line">
                  <span className="text-sm text-content-muted font-medium">Peor posición histórica:</span>
                  <span className="text-sm font-semibold text-content">
                    {renderWorstHistoricalPositionValue(statistics, 'text-xs text-content-subtle ml-1 font-normal')}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-line">
                  <span className="text-sm text-content-muted font-medium">Acumulación histórica:</span>
                  <span className="text-sm font-semibold text-content">{formatPoints(statistics.totalPoints, 1)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-line">
                  <span className="text-sm text-content-muted font-medium">Temporadas activas:</span>
                  <span className="text-sm font-semibold text-content">{statistics.seasonsActive}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-content-muted font-medium">Categorías jugadas:</span>
                  <span className="text-sm font-semibold text-content">{statistics.categoriesPlayed.length}</span>
                </div>
              </div>
            </div>

            <div className={cardClass}>
              <h3 className={cardTitleClass}>Posición por modalidad</h3>
              <TeamRankingRadarChart currentRankings={currentRankings} />
            </div>
          </div>

          {/* Related Teams */}
          {relatedTeams.length > 0 && (
            <div className={cardClass}>
              <h3 className={cardTitleClass}>Equipos relacionados</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {relatedTeams.map((relatedTeam) => (
                  <Link
                    key={relatedTeam.id}
                    to={getTeamPublicUrl(relatedTeam)}
                    className="group flex items-center gap-3 rounded-xl border border-line/70 p-3 transition-colors hover:border-line-strong hover:bg-surface-muted/60"
                  >
                    <TeamLogo name={relatedTeam.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-content group-hover:text-link">{relatedTeam.name}</div>
                      <div className="text-xs text-content-subtle">
                        {relatedTeam.isFilial ? 'Filial' : 'Principal'}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-content-subtle group-hover:text-link" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )
    },
    {
      id: 'rankings',
      label: 'Rankings',
      icon: Trophy,
      badge: Object.keys(currentRankings).length,
      content: (
        <div className={cardClass}>
          <h3 className={cardTitleClass}>Rankings por superficie</h3>
          {Object.keys(currentRankings).length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="No hay rankings disponibles"
              description="Este equipo aún no tiene rankings registrados en ninguna categoría."
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(currentRankings)
                .sort(([, a], [, b]) => a.position - b.position)
                .map(([category, ranking]) => (
                  <li
                    key={category}
                    className="flex items-center gap-4 rounded-2xl border border-line/70 bg-surface-muted/40 p-4"
                  >
                    <PositionMark position={ranking.position} size="lg" />
                    <div className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-content">{getCategoryLabel(category)}</span>
                      <div className="mt-1 flex items-center gap-2">
                        <SurfaceBadge surface={category.split('_')[0].toUpperCase()} />
                        <ChangeIndicator change={ranking.change} />
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="num font-display text-lg font-bold text-content">{formatPoints(ranking.points, 1)}</p>
                      <p className="text-xs text-content-subtle">puntos</p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )
    },
    {
      id: 'tournaments',
      label: 'Campeonatos',
      icon: Calendar,
      badge: tournamentResults.length,
      content: (
        <div className={cardClass}>
          <TournamentTable
            results={tournamentResults}
            getCategoryLabel={getCategoryLabel}
            getTournamentTypeLabel={getTournamentTypeLabel}
            getPositionColor={getPositionColor}
            getSurfaceIcon={getSurfaceIcon}
            getModalityIcon={getModalityIcon}
          />
        </div>
      )
    },
    {
      id: 'evolution',
      label: 'Evolución',
      icon: TrendingUp,
      content: (
        <div className="space-y-5">
          <div className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
            <SegmentedControl<VistaEvolucion>
              ariaLabel="Vista de la evolución"
              value={evolutionView}
              onChange={handleEvolutionViewChange}
              options={[
                { value: 'progresion', label: 'Progresión' },
                { value: 'historico', label: 'Histórico' },
                { value: 'temporadas', label: 'Temporadas' },
              ]}
            />
          </div>
          {evolutionView === 'progresion' && renderProgresion()}
          {evolutionView === 'historico' && renderHistorico()}
          {evolutionView === 'temporadas' && renderTemporadas()}
        </div>
      )
    }
  ]

  const tabsForSticky = tabItems.map(tab => ({
    id: tab.id,
    label: tab.label,
    icon: tab.icon,
    badge: typeof tab.badge === 'number' ? tab.badge : undefined
  }))

  const globalRankingPoints = Object.values(currentRankings).reduce((sum, ranking) => sum + ranking.points, 0)
  const heroPoints = globalRankingPoints > 0 ? globalRankingPoints : statistics.totalPoints

  const shareProps = {
    url: getTeamPublicUrl(team),
    title: `${team.name} - Ranking FEDV`,
    description: `Consulta las estadísticas y resultados de ${team.name} en el Ranking FEDV`,
    size: 'sm' as const,
  }

  // El hero es oscuro; la barra pegajosa es clara, así que necesita la variante clara.
  const shareButton = <ShareButton {...shareProps} variant="dark" />
  const stickyShareButton = <ShareButton {...shareProps} variant="light" />

  const siteBase = resolveSiteBaseUrl()
  const teamPath = getTeamPublicUrl(team)
  const teamSchemaId = `${siteBase}${teamPath}#team`

  return (
    <>
      <JsonLd
        dedupeById={teamSchemaId}
        data={[
          buildBreadcrumbListSchema(
            [{ name: 'Equipos', url: '/equipos' }, { name: team.name }],
            siteBase
          ),
          buildSportsTeamSchema(
            {
              name: team.name,
              slug: team.slug,
              id: team.id,
              location: team.location,
              regionName: team.region?.name,
              logo: team.logo,
            },
            siteBase
          ),
        ]}
      />
      {/* Sticky Header */}
      <StickyHeader
        teamName={team.name}
        teamLogo={team.logo}
        globalPosition={statistics.globalPosition}
        totalPoints={heroPoints}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        tabs={tabsForSticky}
        actions={stickyShareButton}
      />

      <PageHeroShell className="mb-0 border-b border-slate-800" innerClassName="pb-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <Breadcrumbs
                variant="dark"
                items={[
                  { label: 'Equipos', href: '/equipos' },
                  { label: team.name },
                ]}
              />
            </div>
            {shareButton}
          </div>
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-10">
            <div className="team-logo-arcs h-24 w-24 sm:h-28 sm:w-28">
              <TeamLogo
                logo={team.logo}
                name={team.name}
                size="xl"
                className="relative z-10 h-24 w-24 sm:h-28 sm:w-28 ring-4 ring-white/20 shadow-sm"
              />
            </div>
            <div className="flex-1 text-center sm:text-left">
              {team.isFilial && <p data-hero-item className="eyebrow mb-2 text-accent-300">Equipo filial</p>}
              <h1 data-hero-item className="mb-2 font-display text-display-md font-bold text-white">{team.name}</h1>
              <p data-hero-item className="mb-1 text-base text-slate-300 sm:text-lg">
                {team.isFilial && team.parentTeam ? (
                  <>
                    {team.location || team.region?.name ? (
                      <>{team.location || team.region?.name}, </>
                    ) : null}
                    equipo filial de{' '}
                    <Link to={getTeamPublicUrl(team.parentTeam)} className="font-medium text-primary-300 hover:text-primary-200">
                      {team.parentTeam.name}
                    </Link>
                  </>
                ) : (
                  team.location || team.region?.name || 'Sin ubicación'
                )}
              </p>
              {team.region && (
                <p data-hero-item className="inline-flex items-center gap-1.5 text-sm text-slate-400">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Región: {team.region.name}
                </p>
              )}
            </div>
            <div
              data-hero-item
              className="flex flex-shrink-0 divide-x divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] backdrop-blur"
            >
              <div className="px-5 py-4 text-center sm:px-6 sm:text-right">
                <p className="mb-1 flex items-center justify-center gap-1 text-xs font-medium uppercase tracking-wider text-slate-400 sm:justify-end">
                  Puntos
                  <Tooltip
                    variant="onDark"
                    className="-my-3 -mr-2"
                    content="Suma de los puntos del equipo en las modalidades del ranking vigente."
                  />
                </p>
                <AnimatedPoints
                  value={heroPoints}
                  decimals={1}
                  className="num font-display text-3xl font-bold text-accent-300 sm:text-4xl"
                />
              </div>
              <div className="px-5 py-4 text-center sm:px-6 sm:text-right">
                <p className="mb-1 text-xs font-medium uppercase tracking-wider text-slate-400">Ranking global</p>
                <p className="num font-display text-3xl font-bold text-white sm:text-4xl">
                  {statistics.globalPosition ? `${statistics.globalPosition}º` : 'N/A'}
                </p>
              </div>
            </div>
          </div>
          <div className="hero-stats-bar-divider">
            <PageHeroStatsBar
              items={[
                {
                  icon: Calendar,
                  label: 'Campeonatos',
                  value: statistics.totalTournaments,
                },
                {
                  icon: Award,
                  label: 'Podios',
                  value: statistics.podiums,
                },
                {
                  icon: Trophy,
                  label: 'Campeonatos ganados',
                  value: statistics.tournamentsWon,
                },
                {
                  icon: Target,
                  label: 'Mejor posición histórica',
                  value: renderBestHistoricalPositionValue(statistics),
                },
              ]}
            />
          </div>
      </PageHeroShell>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="mb-8">
        <Tabs
          items={tabItems}
          defaultTab={activeTab}
          onChange={handleTabChange}
          variant="pills"
        />
        </div>
      </div>
    </>
  )
}

export default TeamDetailPage
