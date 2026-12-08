import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MapPin, UsersRound, TrendingUp, ArrowUpRight, Trophy, ChevronDown, Info, Clock } from 'lucide-react'
import { regionsService, getRegionPublicUrl, buildRegionPublicSlugById } from '@/services/apiService'
import hybridRankingService from '@/services/hybridRankingService'
import seasonService from '@/services/seasonService'
import { getRegionalCoefficientBaseSeason, formatCoefficient, formatPoints } from '@/utils/rankingCalculations'
import { supabase } from '@/services/supabaseService'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import PageHeroStatsBar from '@/components/layout/PageHeroStatsBar'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import SeasonNavigator, { useSelectedSeason } from '@/components/regions/SeasonNavigator'
import RegionalCoefficientMatrix from '@/components/regions/RegionalCoefficientMatrix'
import RegionalCoefficientBreakdown from '@/components/regions/RegionalCoefficientBreakdown'
import { MODALITY_SHORT, MODALITY_LABELS, getCoefficientColor } from '@/components/regions/constants'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useAuth } from '@/contexts/SimpleAuthContext'
import ErrorState from '@/components/ui/ErrorState'
import CardSkeleton from '@/components/ui/CardSkeleton'
import SectionHeader from '@/components/ui/SectionHeader'
import { cn } from '@/utils/cn'

/** Escala visual del coeficiente: de 0,80 a 1,20 con la media nacional en 1,00. */
const COEF_SCALE = [
  { coef: '0.80', label: 'Sin puntos', relation: '−100%', effect: '−20% en puntos regionales', tone: 'bg-danger' },
  { coef: '0.90', label: '50% por debajo de la media', relation: '−50%', effect: '−10% en puntos regionales', tone: 'bg-warning' },
  { coef: '1.00', label: 'Igual a la media', relation: '0%', effect: 'Sin cambio', tone: 'bg-content-subtle' },
  { coef: '1.10', label: '50% por encima de la media', relation: '+50%', effect: '+10% en puntos regionales', tone: 'bg-primary-500' },
  { coef: '1.20', label: '≥ doble de la media', relation: '+100% o más', effect: '+20% en puntos regionales', tone: 'bg-success' },
]

const RegionsPage = () => {
  usePageMeta({ title: 'Regiones', description: 'Las regiones del ranking FEDV y el coeficiente regional de cada una.' })

  const { isAdmin } = useAuth()
  const [regionStats, setRegionStats] = useState<{
    mostActive: { name: string; count: number } | null
    pointsByName: Record<string, number>
  }>({ mostActive: null, pointsByName: {} })

  const { data: regionsData, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['regions'],
    queryFn: () => regionsService.getAll(),
  })

  const regions = regionsData?.data || []
  const sortedRegions = [...regions].sort((a, b) => a.name.localeCompare(b.name))
  const regionSlugById = useMemo(() => buildRegionPublicSlugById(regions), [regions])

  const { data: coeffSeasonInfo } = useQuery({
    queryKey: ['regional-coeff-season-info'],
    queryFn: async () => {
      const currentSeason = await hybridRankingService.getMostRecentSeason()
      return {
        currentSeason,
        coefficientSeason: getRegionalCoefficientBaseSeason(currentSeason),
      }
    },
  })

  const referenceSeason = coeffSeasonInfo?.coefficientSeason

  const { data: availableSeasons = [] } = useQuery({
    queryKey: ['regional-coefficient-seasons'],
    queryFn: () => seasonService.listRegionalCoefficientSeasons(),
  })

  const selectedSeason = useSelectedSeason(availableSeasons, referenceSeason)

  const { data: regionalCoefficients, isLoading: isLoadingCoeffs } = useQuery({
    queryKey: ['regional-coefficients', referenceSeason],
    queryFn: () => seasonService.getRegionalCoefficients(referenceSeason!),
    enabled: !!referenceSeason,
  })

  const { data: historicalCoefficients, isLoading: isLoadingHistoricalCoeffs } = useQuery({
    queryKey: ['regional-coefficients', selectedSeason],
    queryFn: () => seasonService.getRegionalCoefficients(selectedSeason),
    enabled: !!selectedSeason,
  })

  const { data: breakdown, isLoading: isLoadingBreakdown } = useQuery({
    queryKey: ['regional-coefficient-breakdown', selectedSeason],
    queryFn: () => seasonService.getRegionalCoefficientBreakdown(selectedSeason),
    enabled: !!selectedSeason,
  })

  const coeffMap = new Map<string, Record<string, number>>()
  ;(regionalCoefficients || []).forEach(c => {
    if (!coeffMap.has(c.regionId)) coeffMap.set(c.regionId, {})
    coeffMap.get(c.regionId)![c.modality] = c.coefficient
  })

  useEffect(() => {
    const calculateRegionStats = async () => {
      try {
        const refSeason = await hybridRankingService.getMostRecentSeason()
        const categories = ['beach_mixed', 'beach_open', 'beach_women', 'grass_mixed', 'grass_open', 'grass_women']
        const allCategoryData = await Promise.all(
          categories.map(cat => hybridRankingService.getRankingFromSeasonPoints(cat as never, refSeason))
        )

        const teamGlobalPoints: Record<string, { team: { team_id: string }; totalPoints: number }> = {}
        allCategoryData.forEach(categoryData => {
          categoryData.forEach(team => {
            const teamId = team.team_id
            if (!teamGlobalPoints[teamId]) teamGlobalPoints[teamId] = { team, totalPoints: 0 }
            teamGlobalPoints[teamId].totalPoints += team.total_points || 0
          })
        })

        const globalRanking = Object.values(teamGlobalPoints).map(item => ({
          ...item.team,
          global_points: item.totalPoints,
        }))

        const teamIds = globalRanking.map(team => team.team_id)
        if (!supabase) return
        const { data: teamsData } = await supabase
          .from('teams')
          .select('id, regionId, regions:regionId(id, name)')
          .in('id', teamIds)

        const teamRegionMap = new Map(
          teamsData?.map(team => [team.id, (team.regions as { name?: string } | null)?.name || 'Sin región']) || []
        )

        const regionStatsMap: Record<string, { count: number; totalPoints: number }> = {}
        globalRanking.forEach(team => {
          const regionName = teamRegionMap.get(team.team_id) || 'Sin región'
          if (!regionStatsMap[regionName]) regionStatsMap[regionName] = { count: 0, totalPoints: 0 }
          regionStatsMap[regionName].count++
          regionStatsMap[regionName].totalPoints += team.global_points || 0
        })

        const mostActive = Object.entries(regionStatsMap)
          .map(([name, data]) => ({ name, count: data.count }))
          .sort((a, b) => b.count - a.count)[0]

        const pointsByName = Object.fromEntries(
          Object.entries(regionStatsMap).map(([name, data]) => [name, data.totalPoints])
        )

        setRegionStats({ mostActive: mostActive || null, pointsByName })
      } catch (err) {
        console.error('Error calculando estadísticas de regiones:', err)
      }
    }

    if (regions.length > 0) calculateRegionStats()
  }, [regions])

  const totalRegions = regions.length
  const totalTeams = regions.reduce((sum, r) => sum + (r._count?.teams || r.teams?.length || 0), 0)

  const regionAvgCoefs = regions.map(r => {
    const modCoefs = coeffMap.get(r.id)
    if (!modCoefs) return { name: r.name, avg: 1.0 }
    const vals = Object.values(modCoefs)
    return { name: r.name, avg: vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 1.0 }
  })
  const highestCoef = [...regionAvgCoefs].sort((a, b) => b.avg - a.avg)[0]
  const highestCoefPoints = highestCoef?.name ? regionStats.pointsByName[highestCoef.name] : undefined

  if (error) {
    return (
      <PageContainer>
        <PageHeader title="Regiones" breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Regiones' }]} />} />
        <div className="rounded-card border border-line/70 bg-surface">
          <ErrorState title="Error al cargar las regiones" onRetry={() => refetch()} retrying={isFetching} />
        </div>
      </PageContainer>
    )
  }

  const highestCoefLabel = highestCoef
    ? `Mayor coef. activo · promedio ${formatCoefficient(highestCoef.avg)}${
        highestCoefPoints != null ? ` · ${formatPoints(highestCoefPoints, 1)} pts` : ''
      }`
    : 'Mayor coef. activo'

  const mostActiveLabel = regionStats.mostActive
    ? `Región más activa · ${regionStats.mostActive.count} equipos`
    : 'Región más activa'

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Federaciones territoriales"
        title="Regiones"
        subtitle={
          referenceSeason
            ? `Coeficientes activos calculados con datos hasta ${referenceSeason} (aplican a regionales ${coeffSeasonInfo?.currentSeason || ''})`
            : 'Explora las regiones participantes en el ranking FEDV'
        }
        breadcrumbs={<Breadcrumbs variant="dark" items={[{ label: 'Regiones' }]} />}
        statsBar={
          <PageHeroStatsBar
            isLoading={isLoading}
            items={[
              {
                icon: MapPin,
                label: 'Total regiones',
                value: totalRegions,
              },
              {
                icon: UsersRound,
                label: 'Total equipos',
                value: totalTeams,
              },
              {
                icon: UsersRound,
                label: mostActiveLabel,
                value: regionStats.mostActive?.name || 'N/A',
              },
              {
                icon: TrendingUp,
                label: highestCoefLabel,
                value: highestCoef?.name || 'N/A',
              },
            ]}
          />
        }
      />

      {!isLoadingCoeffs && referenceSeason && (regionalCoefficients?.length ?? 0) === 0 && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-subtle p-4 text-sm text-content"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          {isAdmin ? (
            <p>
              No hay coeficientes guardados para la temporada {referenceSeason}. Ejecuta{' '}
              <strong>Reconstruir todo el sistema</strong> en Admin → Temporadas (con sesión iniciada) o{' '}
              <code className="rounded bg-surface/70 px-1">npm run backfill-regional-coefficients</code>.
            </p>
          ) : (
            <p>
              Los coeficientes de la temporada {referenceSeason} aún no se han publicado. Mientras tanto, las regiones
              se muestran con coeficiente 1,00.
            </p>
          )}
        </div>
      )}

      <SectionHeader
        id="regiones-lista"
        eyebrow={referenceSeason ? `Coeficientes ${referenceSeason}` : undefined}
        title="Todas las regiones"
        description="Equipos, campeonatos y el coeficiente activo de cada modalidad."
      />
      {isLoading ? (
        <div className="mb-12">
          <CardSkeleton count={6} />
        </div>
      ) : (
        <ul className="mb-12 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sortedRegions.map((region) => {
            const modCoefs = coeffMap.get(region.id)
            return (
              <li key={region.id} data-reveal>
                <Link
                  to={getRegionPublicUrl(region, regionSlugById)}
                  className="group flex h-full flex-col rounded-card border border-line/70 bg-surface p-5 shadow-raised transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-link transition-colors group-hover:bg-primary-600 group-hover:text-white">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="min-w-0 flex-1 truncate font-display text-lg font-bold tracking-tight text-content transition-colors group-hover:text-link">
                      {region.name}
                    </h3>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-content-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-link"
                      aria-hidden="true"
                    />
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line/70 ring-1 ring-line/70">
                    <div className="flex items-center gap-2 bg-surface-muted/60 px-3 py-2.5">
                      <UsersRound className="h-4 w-4 text-content-subtle" aria-hidden="true" />
                      <dt className="sr-only">Equipos</dt>
                      <dd className="text-sm text-content-muted">
                        <span className="num font-display text-base font-bold text-content">
                          {region._count?.teams || region.teams?.length || 0}
                        </span>{' '}
                        equipos
                      </dd>
                    </div>
                    <div className="flex items-center gap-2 bg-surface-muted/60 px-3 py-2.5">
                      <Trophy className="h-4 w-4 text-content-subtle" aria-hidden="true" />
                      <dt className="sr-only">Campeonatos</dt>
                      <dd className="text-sm text-content-muted">
                        <span className="num font-display text-base font-bold text-content">
                          {region._count?.tournaments || region.tournaments?.length || 0}
                        </span>{' '}
                        campeonatos
                      </dd>
                    </div>
                  </dl>

                  {modCoefs ? (
                    <div className="mt-4">
                      <p className="eyebrow mb-2">Coef. por modalidad</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {Object.entries(MODALITY_SHORT).map(([mod]) => {
                          const coef = modCoefs[mod] ?? 1.0
                          return (
                            <div
                              key={mod}
                              className={cn('rounded-lg px-2 py-1.5', getCoefficientColor(coef))}
                              title={MODALITY_LABELS[mod]}
                            >
                              <div className="num font-display text-sm font-bold">{formatCoefficient(coef)}</div>
                              <div className="truncate text-xs opacity-80">{MODALITY_LABELS[mod]}</div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs italic text-content-subtle">Coeficientes pendientes de cálculo</p>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <section aria-labelledby="historico-coef" className="mb-12 rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-6" data-reveal>
        <p className="eyebrow mb-1">Temporada a temporada</p>
        <h2 id="historico-coef" className="mb-4 font-display text-xl font-bold tracking-tight text-content">Histórico de coeficientes</h2>
        <SeasonNavigator
          seasons={availableSeasons}
          defaultSeason={referenceSeason}
          calculationSeason={breakdown?.calculationSeason || selectedSeason}
          appliesToSeason={breakdown?.appliesToSeason}
        />
        <div className="mt-6">
          <RegionalCoefficientMatrix
            regions={sortedRegions}
            coefficients={historicalCoefficients || []}
            season={selectedSeason}
            isLoading={isLoadingHistoricalCoeffs}
            slugById={regionSlugById}
          />
        </div>
        <div className="mt-6">
          <RegionalCoefficientBreakdown
            breakdown={breakdown}
            isLoading={isLoadingBreakdown}
          />
        </div>
      </section>

      <section aria-labelledby="coef-explicacion" className="mb-8 rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-7" data-reveal>
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-link">
            <Info className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="coef-explicacion" className="font-display text-xl font-bold tracking-tight text-content">
            Cómo se calcula el coeficiente regional
          </h2>
        </div>

        <ol className="grid gap-3 text-sm text-content-muted md:grid-cols-3">
          <li className="rounded-2xl bg-surface-muted/60 p-4 ring-1 ring-inset ring-line/50">
            <p className="eyebrow mb-1.5 text-link">Paso 1</p>
            Al final de cada temporada, sumamos los puntos que tienen los equipos de cada región en el ranking (incluye
            CE1 y CE2 de las últimas 4 temporadas con coeficiente de antigüedad 1.0 / 0.8 / 0.5 / 0.2).
          </li>
          <li className="rounded-2xl bg-surface-muted/60 p-4 ring-1 ring-inset ring-line/50">
            <p className="eyebrow mb-1.5 text-link">Paso 2</p>
            Calculamos la media nacional: total de puntos de todas las regiones dividido entre el número de regiones.
          </li>
          <li className="rounded-2xl bg-surface-muted/60 p-4 ring-1 ring-inset ring-line/50">
            <p className="eyebrow mb-1.5 text-link">Paso 3</p>
            La desviación de cada región respecto a la media determina el coeficiente. Una región con el doble de la
            media obtiene +20% (máximo). Una región en cero obtiene −20% (mínimo).
          </li>
        </ol>

        {/* Escala: cada punto de la regla es una fila de la antigua tabla */}
        <div className="mt-8">
          <p className="eyebrow mb-4">Del mínimo al máximo</p>
          <div className="relative">
            <div
              className="absolute left-0 right-0 top-[0.4375rem] hidden h-1.5 rounded-full bg-gradient-to-r from-danger via-content-subtle/40 to-success md:block"
              aria-hidden="true"
            />
            <ul className="relative grid gap-3 md:grid-cols-5 md:gap-4">
              {COEF_SCALE.map((step) => (
                <li key={step.coef} className="flex items-start gap-3 md:flex-col md:items-center md:text-center">
                  <span className={cn('mt-0.5 h-5 w-5 shrink-0 rounded-full ring-4 ring-surface md:mt-0', step.tone)} aria-hidden="true" />
                  <div>
                    <p className="num font-display text-lg font-bold text-content">{step.coef}</p>
                    <p className="text-sm font-medium text-content">{step.label}</p>
                    <p className="text-xs text-content-subtle">
                      Relación con la media: {step.relation} · {step.effect}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <details className="group mt-8 rounded-2xl border border-line/70 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-content">
            Ver la fórmula exacta
            <ChevronDown className="h-4 w-4 text-content-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-4 border-t border-line/70 p-4 text-sm text-content-muted">
            <div className="overflow-x-auto rounded-xl bg-brand-subtle p-4">
              <p className="whitespace-nowrap text-center font-mono text-base text-brand-strong">
                coef = clamp(1.0 + (pts_región − media_nacional) / media_nacional × <strong>0.20</strong>, 0.80, 1.20)
              </p>
            </div>
            <p>
              <strong>El 0.20 no es arbitrario</strong>: es exactamente el tope que se ha fijado (±20%). No hay
              parámetros ocultos.
            </p>
          </div>
        </details>

        <div className="mt-4 rounded-2xl border border-warning/30 bg-warning-subtle p-4 text-xs text-content">
          <strong>Nota:</strong> El coeficiente se calcula por separado para las 6 modalidades (playa mixto, playa
          open, playa femenino, césped mixto, césped open, césped femenino), aunque actualmente solo se aplica a las
          modalidades que tienen campeonatos regionales. El sistema está preparado para incorporar nuevas modalidades
          automáticamente.
        </div>
      </section>
    </PageContainer>
  )
}

export default RegionsPage
