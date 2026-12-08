import React, { useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Calendar, MapPin, Trophy, UsersRound, Users, BarChart3, Clock } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { useQuery } from '@tanstack/react-query'
import { tournamentsService, getTeamPublicUrl, getTournamentPublicUrl } from '@/services/apiService'
import seasonService from '@/services/seasonService'
import { buildRegionalCoefficientLookup, formatInteger, formatSeasonFromYear, getPreviousSeasonLabel, getWeightedRegionalPoints, roundPoints, formatCoefficient } from '@/utils/rankingCalculations'
import { translateSurface, translateModality, translateTournamentType } from '@/utils/translations'
import TeamLogo from '@/components/ui/TeamLogo'
import ShareButton from '@/components/ui/ShareButton'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import PageHeroStatsBar from '@/components/layout/PageHeroStatsBar'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import EmptyState from '@/components/ui/EmptyState'
import ErrorState from '@/components/ui/ErrorState'
import { PositionMark } from '@/components/ui/Badges'
import { cn } from '@/utils/cn'
import DataTable from '@/components/ui/DataTable'
import DetailHeaderSkeleton from '@/components/ui/DetailHeaderSkeleton'
import ContentGridSkeleton from '@/components/ui/ContentGridSkeleton'
import TableSkeleton from '@/components/ui/TableSkeleton'
import { resolveSiteBaseUrl, usePageMeta } from '@/hooks/usePageMeta'
import { useChartTheme } from '@/utils/chartTheme'
import { buildTournamentPageDescription, buildTournamentPageTitle } from '@/utils/seoTitles'
import JsonLd from '@/components/seo/JsonLd'
import { buildBreadcrumbListSchema, buildSportsEventSchema } from '@/utils/structuredData'

interface Tournament {
  id: string
  name: string
  slug?: string | null
  year: number
  type: string
  surface: string
  category: string
  regionId?: string
  region?: {
    id: string
    name: string
    coefficient: number
  }
  startDate?: string
  endDate?: string
  location?: string
  description?: string
  season?: string
  split?: string
  is_finished?: boolean
  regional_coefficient?: number
  positions?: Position[]
}

interface Position {
  id: string
  tournamentId: string
  teamId: string
  position: number
  points: number
  team?: {
    id: string
    name: string
    region?: {
      name: string
    }
  }
}

interface TeamPosition {
  id: string
  position: number
  team: {
    id: string
    name: string
    region: string
    regionId?: string
    logo?: string | null
  }
  basePoints: number
  points: number
  coefficient: number
}

interface RegionStats {
  name: string
  teams: number
  percentage: number
  color: string
}

const iconClass = 'h-5 w-5 text-content-subtle mr-3 flex-shrink-0'

const TOURNAMENT_TYPE_HEADING: Record<string, string> = {
  CE1: 'Campeonato de España 1ª División',
  CE2: 'Campeonato de España 2ª División',
  REGIONAL: 'Campeonato Regional',
}

const parseLocalDate = (dateString: string): Date => {
  if (dateString.includes('T')) return new Date(dateString)
  return new Date(`${dateString}T00:00:00`)
}

const formatSpanishDay = (date: Date, includeYear: boolean): string => {
  const day = date.getDate()
  const month = date.toLocaleDateString('es-ES', { month: 'long' })
  if (!includeYear) return `${day} de ${month}`
  return `${day} de ${month} de ${date.getFullYear()}`
}

/** Rango de fechas tipo "6 y 7 de marzo de 2026". */
const formatTournamentDateRange = (startDate?: string, endDate?: string): string | null => {
  if (!startDate && !endDate) return null
  if (startDate && !endDate) return formatSpanishDay(parseLocalDate(startDate), true)
  if (!startDate && endDate) return formatSpanishDay(parseLocalDate(endDate), true)

  const start = parseLocalDate(startDate!)
  const end = parseLocalDate(endDate!)

  if (start.toDateString() === end.toDateString()) {
    return formatSpanishDay(start, true)
  }

  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    const month = start.toLocaleDateString('es-ES', { month: 'long' })
    return `${start.getDate()} y ${end.getDate()} de ${month} de ${start.getFullYear()}`
  }

  if (start.getFullYear() === end.getFullYear()) {
    return `${formatSpanishDay(start, false)} y ${formatSpanishDay(end, true)}`
  }

  return `${formatSpanishDay(start, true)} – ${formatSpanishDay(end, true)}`
}

const buildTournamentHeroTitle = (tournament: Tournament): string => {
  const typeLabel = TOURNAMENT_TYPE_HEADING[tournament.type] || translateTournamentType(tournament.type)
  const modality = `${translateSurface(tournament.surface)} ${translateModality(tournament.category)}`
  const season = formatSeasonFromYear(tournament.year)
  const parts = [typeLabel]

  if (tournament.type === 'REGIONAL' && tournament.region?.name) {
    parts.push(tournament.region.name)
  }

  parts.push(modality, season)
  return parts.join(' · ')
}

const buildTournamentHeroSubtitle = (tournament: Tournament): string | undefined => {
  const parts = [
    tournament.location?.trim() || null,
    formatTournamentDateRange(tournament.startDate, tournament.endDate),
  ].filter(Boolean) as string[]

  return parts.length > 0 ? parts.join(', ') : undefined
}

const buildTournamentBreadcrumbLabel = (tournament: Tournament): string => {
  const modality = `${translateSurface(tournament.surface)} ${translateModality(tournament.category)}`
  const season = formatSeasonFromYear(tournament.year)
  if (tournament.type === 'REGIONAL' && tournament.region?.name) {
    return `${tournament.region.name} · ${modality} · ${season}`
  }
  return `${modality} · ${season}`
}

const IconFrisbee = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </svg>
)

const IconSpain = ({ className = iconClass }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M5 9.5 6.5 6.5 9.5 4.5 13 4 16.5 6 18.5 9.5 19 13 18 16.5 15.5 19.5 12 20.5 8.5 19 6 16 5 12.5Z" />
    <circle cx="19.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="20.8" cy="14.2" r="0.6" fill="currentColor" stroke="none" />
  </svg>
)

const TournamentDetailPage: React.FC = () => {
  const chart = useChartTheme()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  
  // Obtener datos del torneo usando React Query
  const {
    data: tournamentData,
    isLoading: tournamentLoading,
    error: tournamentError,
    refetch: refetchTournament,
    isFetching: tournamentFetching,
  } = useQuery({
    queryKey: ['tournament', id],
    queryFn: () => tournamentsService.getBySlugOrId(id!),
    enabled: !!id,
    retry: 1
  })

  const tournament = tournamentData?.data

  useEffect(() => {
    if (!tournament?.slug || !id || id === tournament.slug) return
    navigate(getTournamentPublicUrl(tournament), { replace: true })
  }, [tournament, id, navigate])

  const heroTitle = tournament ? buildTournamentHeroTitle(tournament) : undefined
  const heroSubtitle = tournament ? buildTournamentHeroSubtitle(tournament) : undefined
  const breadcrumbLabel = tournament ? buildTournamentBreadcrumbLabel(tournament) : undefined

  const isNotFound = !tournamentLoading && !tournament && !tournamentError

  usePageMeta({
    title: tournament
      ? buildTournamentPageTitle(tournament)
      : isNotFound
        ? 'Campeonato no encontrado'
        : undefined,
    omitBrandSuffix: true,
    description: tournament ? buildTournamentPageDescription(tournament) : undefined,
    robots: isNotFound ? 'noindex' : undefined,
  })

  const isRegional = tournament?.type === 'REGIONAL'
  const tournamentSeason = tournament?.year ? formatSeasonFromYear(tournament.year) : null
  const coefficientBaseSeason = tournamentSeason
    ? getPreviousSeasonLabel(tournamentSeason)
    : null

  const { data: regionalCoefficients } = useQuery({
    queryKey: ['tournament-regional-coefficients', coefficientBaseSeason],
    queryFn: () => seasonService.getRegionalCoefficients(coefficientBaseSeason!),
    enabled: isRegional && !!coefficientBaseSeason,
  })

  // Procesar posiciones: en torneos REGIONAL los puntos mostrados incluyen el coeficiente.
  const coefficientLookup = React.useMemo(() => {
    if (!coefficientBaseSeason || !regionalCoefficients?.length) return new Map<string, number>()
    return buildRegionalCoefficientLookup(
      regionalCoefficients.map(c => ({ ...c, season: coefficientBaseSeason }))
    )
  }, [coefficientBaseSeason, regionalCoefficients])

  const positions: TeamPosition[] = React.useMemo(() => {
    if (!tournament?.positions || !tournamentSeason) return []

    return tournament.positions
      .map(pos => {
        const teamRegionId =
          (pos.teams as any)?.regionId ||
          (pos.teams as any)?.region?.id ||
          tournament.regionId ||
          tournament.region?.id

        const basePoints = pos.points || 0
        const weighted = getWeightedRegionalPoints(
          basePoints,
          tournament.type,
          tournament.surface,
          tournament.category,
          teamRegionId,
          tournamentSeason,
          coefficientLookup
        )

        return {
          id: pos.id,
          position: pos.position,
          team: {
            id: pos.teams?.id || `unknown-${pos.position}`,
            name: pos.teams?.name || `Equipo Posición ${pos.position}`,
            region: pos.teams?.region?.name || tournament.region?.name || 'Sin región',
            regionId: teamRegionId,
            logo: pos.teams?.logo ?? null,
          },
          basePoints: weighted.basePoints,
          points: weighted.points,
          coefficient: weighted.coefficient,
        }
      })
      .sort((a, b) => a.position - b.position)
  }, [tournament, tournamentSeason, coefficientLookup])


  // Calcular estadísticas de región basadas en datos reales
  const regionStats: RegionStats[] = React.useMemo(() => {
    const regionCounts: { [key: string]: number } = {}
    positions.forEach(pos => {
      const regionName = pos.team.region
      regionCounts[regionName] = (regionCounts[regionName] || 0) + 1
    })

    const colors = chart.series
    return Object.entries(regionCounts).map(([name, teams], index) => ({
      name,
      teams,
      percentage: (teams / positions.length) * 100,
      color: colors[index % colors.length]
    }))
  }, [positions, chart])

  // Calcular estadísticas del torneo
  const totalPoints = roundPoints(positions.reduce((sum, pos) => sum + pos.points, 0))
  const totalTeams = positions.length

  const podium = positions.filter((p) => p.position >= 1 && p.position <= 3).slice(0, 3)

  // Función para formatear fechas
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Sin fecha'
    
    // Si ya tiene formato ISO completo, usarlo directamente
    let date: Date
    if (dateString.includes('T')) {
      date = new Date(dateString)
    } else {
      // Si solo tiene fecha, agregar hora para evitar zona horaria
      date = new Date(dateString + 'T00:00:00')
    }
    
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  if (tournamentLoading) {
    return (
      <PageContainer>
        <DetailHeaderSkeleton />
        <ContentGridSkeleton />
        <TableSkeleton rows={10} columns={5} showLeadingAvatar />
      </PageContainer>
    )
  }

  if (tournamentError) {
    return (
      <PageContainer>
        <PageHeader
          title="Error al cargar el campeonato"
          breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Campeonatos', href: '/campeonatos' }, { label: 'Error' }]} />}
        />
        <div className="rounded-card border border-line/70 bg-surface">
          <ErrorState
            title="Error al cargar el campeonato"
            description="No se pudo cargar la información del campeonato."
            onRetry={() => refetchTournament()}
            retrying={tournamentFetching}
          />
        </div>
      </PageContainer>
    )
  }

  if (!tournament) {
    return (
      <PageContainer>
        <PageHeader
          title="Campeonato no encontrado"
          breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Campeonatos', href: '/campeonatos' }, { label: 'No encontrado' }]} />}
        />
        <EmptyState
          icon={Trophy}
          title="Campeonato no encontrado"
          description="El campeonato que buscas no existe o ha sido eliminado."
          actionLink={{
            label: 'Volver a campeonatos',
            href: '/campeonatos',
          }}
        />
      </PageContainer>
    )
  }

  const siteBase = resolveSiteBaseUrl()
  const tournamentPath = getTournamentPublicUrl(tournament)
  const eventSchemaId = `${siteBase}${tournamentPath}#event`
  const tournamentTitle = buildTournamentPageTitle(tournament)

  return (
    <PageContainer>
      <JsonLd
        dedupeById={eventSchemaId}
        data={[
          buildBreadcrumbListSchema(
            [
              { name: 'Campeonatos', url: '/campeonatos' },
              { name: breadcrumbLabel || tournament.name },
            ],
            siteBase
          ),
          buildSportsEventSchema(
            {
              id: tournament.id,
              slug: tournament.slug,
              type: tournament.type,
              year: tournament.year,
              surface: tournament.surface,
              category: tournament.category,
              region: tournament.region,
              startDate: tournament.startDate,
              endDate: tournament.endDate,
              location: tournament.location,
            },
            siteBase,
            tournamentTitle,
            tournament.positions
              ?.slice()
              .sort((a, b) => a.position - b.position)
              .slice(0, 15)
              .map((pos) => ({
                position: pos.position,
                teamName: pos.teams?.name ?? `Equipo posición ${pos.position}`,
                teamId: pos.teams?.id,
                points: pos.points,
              }))
          ),
        ]}
      />
      <PageHeader
        eyebrow={translateTournamentType(tournament.type)}
        title={heroTitle || tournament.name}
        subtitle={heroSubtitle}
        breadcrumbs={
          <Breadcrumbs
            variant="dark"
            items={[
              { label: 'Campeonatos', href: '/campeonatos' },
              { label: breadcrumbLabel || tournament.name },
            ]}
          />
        }
        actions={
          <ShareButton
            url={getTournamentPublicUrl(tournament)}
            title={`${heroTitle || tournament.name} - Ranking FEDV`}
            description={`Clasificación y puntos otorgados en ${heroTitle || tournament.name}`}
            variant="dark"
            size="sm"
          />
        }
        statsBar={
          <PageHeroStatsBar
            items={[
              {
                icon: Calendar,
                label: 'Temporada',
                value: tournamentSeason || tournament.year,
                raw: true,
              },
              {
                icon: UsersRound,
                label: 'Nº equipos',
                value: totalTeams,
              },
              {
                icon: BarChart3,
                label: 'Puntos repartidos',
                value: totalPoints,
              },
              {
                icon: Trophy,
                label: 'Campeón',
                value: podium[0]?.team.name || '—',
                raw: true,
              },
            ]}
          />
        }
      />

      {/* Resultados: lo primero que se viene a buscar */}
      <section aria-labelledby="resultados-title" className="mb-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3" data-reveal>
          <div>
            <p className="eyebrow mb-2 text-accent-600 dark:text-accent-400">Clasificación</p>
            <h2 id="resultados-title" className="font-display text-display-sm font-bold text-content">
              Resultados finales
            </h2>
            {isRegional && coefficientBaseSeason && (
              <p className="mt-2 max-w-2xl text-sm text-content-muted">
                Coeficiente regional de la temporada {coefficientBaseSeason} aplicado a los puntos base del campeonato.
              </p>
            )}
          </div>
        </div>

        {positions.length === 0 ? (
          <div className="rounded-card border border-line/70 bg-surface">
            <EmptyState
              icon={Trophy}
              title="No hay resultados disponibles"
              description="Este campeonato aún no tiene resultados registrados."
            />
          </div>
        ) : (
          <>
            {podium.length >= 3 && (
              <ol className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end sm:gap-4" aria-label="Podio">
                {[podium[1], podium[0], podium[2]].map((p) => (
                  <li
                    key={p.id}
                    data-reveal
                    className={cn(
                      'relative overflow-hidden rounded-card border bg-surface p-5 text-center shadow-raised',
                      p.position === 1
                        ? 'order-first border-gold/40 sm:order-none sm:pb-8 sm:pt-7'
                        : 'border-line/70',
                      p.position === 2 && 'sm:order-none',
                      p.position === 3 && 'sm:order-none'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute inset-x-0 top-0 h-1',
                        p.position === 1 ? 'bg-gold' : p.position === 2 ? 'bg-silver' : 'bg-bronze'
                      )}
                      aria-hidden="true"
                    />
                    {p.position === 1 && (
                      <span
                        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-gold-subtle/70 to-transparent"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative flex flex-row items-center gap-4 text-left sm:flex-col sm:gap-3 sm:text-center">
                      <TeamLogo name={p.team.name} logo={p.team.logo} size={p.position === 1 ? 'xl' : 'lg'} />
                      <div className="min-w-0 flex-1 sm:flex-none">
                        <p className="eyebrow flex items-center gap-1.5 sm:justify-center">
                          <PositionMark position={p.position} size="sm" className="h-5 w-5 text-[0.625rem]" />
                          {p.position}º puesto
                        </p>
                        <Link
                          to={getTeamPublicUrl(p.team)}
                          className={cn(
                            'mt-1 block truncate font-display font-bold tracking-tight text-content hover:text-link',
                            p.position === 1 ? 'text-xl' : 'text-lg'
                          )}
                        >
                          {p.team.name}
                        </Link>
                        <p className="truncate text-sm text-content-subtle">{p.team.region}</p>
                      </div>
                      <p className="num shrink-0 font-display text-lg font-bold text-content sm:mt-1">
                        {formatInteger(p.points)} <span className="text-xs font-medium text-content-subtle">pts</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            <DataTable
              caption="Resultados finales del campeonato"
              darkHeader={false}
              className="rounded-card border-line/70 shadow-raised"
            >
              <thead className="border-b border-line bg-surface-muted/60">
                <tr>
                  <th className="w-14 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-content-subtle sm:w-20 sm:px-6">
                    Pos.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-content-subtle sm:px-6">
                    Equipo
                  </th>
                  <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-content-subtle sm:table-cell sm:px-6">
                    Región
                  </th>
                  {isRegional && (
                    <th className="hidden px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-content-subtle sm:table-cell sm:px-6">
                      Coeficiente
                    </th>
                  )}
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-content-subtle sm:px-6">
                    Puntos
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70 bg-surface">
                {positions.map((position) => (
                  <tr
                    key={position.id}
                    className={cn(
                      'transition-colors hover:bg-surface-muted/60',
                      position.position === 1 && 'bg-gradient-to-r from-gold-subtle/50 to-transparent'
                    )}
                  >
                    <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                      <PositionMark position={position.position} size="sm" />
                    </td>
                    <td className="px-4 py-3 sm:px-6">
                      <div className="flex items-center gap-3">
                        <TeamLogo name={position.team.name} logo={position.team.logo} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={getTeamPublicUrl(position.team)}
                            className="font-semibold text-content transition-colors hover:text-link"
                          >
                            {position.team.name}
                          </Link>
                          <p className="text-xs text-content-subtle sm:hidden">{position.team.region}</p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-sm text-content-muted sm:table-cell sm:px-6">
                      {position.team.region}
                    </td>
                    {isRegional && (
                      <td className="num hidden whitespace-nowrap px-4 py-3 text-right text-sm text-content-muted sm:table-cell sm:px-6">
                        ×{formatCoefficient(position.coefficient)}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-3 text-right sm:px-6">
                      <div className="num font-display text-sm font-bold text-content">
                        {formatInteger(position.points)}
                      </div>
                      {isRegional && position.coefficient !== 1 && (
                        <div className="num text-xs text-content-subtle">
                          <span className="sm:hidden">×{formatCoefficient(position.coefficient)} · </span>
                          base {formatInteger(position.basePoints)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </>
        )}
      </section>

      {/* Información y distribución por regiones */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section
          data-reveal
          aria-labelledby="sobre-title"
          className="rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-6 lg:col-span-2"
        >
          <h2 id="sobre-title" className="mb-4 font-display text-lg font-bold tracking-tight text-content">
            Sobre el campeonato
          </h2>
          {tournament.description && (
            <p className="mb-6 leading-relaxed text-content-muted">{tournament.description}</p>
          )}
          <dl className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
            {[
              { icon: <Trophy className={iconClass} />, label: 'Tipo', value: translateTournamentType(tournament.type) },
              { icon: <IconFrisbee />, label: 'Superficie', value: translateSurface(tournament.surface) },
              { icon: <Users className={iconClass} />, label: 'Categoría', value: translateModality(tournament.category) },
              {
                icon: <IconSpain />,
                label: 'Región',
                value: tournament.type === 'REGIONAL' ? tournament.region?.name || 'Sin región' : 'Nacional',
              },
              { icon: <Clock className={iconClass} />, label: 'Inicio', value: formatDate(tournament.startDate) },
              { icon: <Clock className={iconClass} />, label: 'Fin', value: formatDate(tournament.endDate) },
              { icon: <MapPin className={iconClass} />, label: 'Ubicación', value: tournament.location || 'Sin ubicación' },
            ].map((row) => (
              <div key={row.label} className="flex items-center border-b border-line/60 py-3">
                {row.icon}
                <dt className="text-sm text-content-muted">{row.label}</dt>
                <dd className="ml-auto pl-3 text-right text-sm font-semibold text-content">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {regionStats.length > 0 && (
          <section
            data-reveal
            aria-labelledby="regiones-title"
            className="rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-6"
          >
            <h2 id="regiones-title" className="mb-4 font-display text-lg font-bold tracking-tight text-content">
              Distribución por regiones
            </h2>
            <div className="relative mb-4 flex justify-center">
              <ResponsiveContainer width={200} height={200}>
                <PieChart>
                  <Pie
                    data={regionStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={2}
                    cornerRadius={4}
                    stroke="none"
                    dataKey="teams"
                    animationDuration={900}
                  >
                    {regionStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="num font-display text-2xl font-bold text-content">{totalTeams}</span>
                <span className="text-xs text-content-subtle">equipos</span>
              </div>
            </div>
            <ul className="space-y-2">
              {regionStats.map((region, index) => (
                <li key={index} className="flex items-center text-sm">
                  <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: region.color }} />
                  <span className="text-content">{region.name}</span>
                  <span className="num ml-auto text-content-muted">{region.teams}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PageContainer>
  )
}

export default TournamentDetailPage
