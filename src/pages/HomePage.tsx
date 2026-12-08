import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, BookOpen, MapPin, Trophy, UsersRound } from 'lucide-react'
import { homePageService, HomePageTeam } from '@/services/homePageService'
import hybridRankingService from '@/services/hybridRankingService'
import SummaryCard from '@/components/ranking/SummaryCard'
import RankingOnboarding from '@/components/home/RankingOnboarding'
import HomeHero from '@/components/home/HomeHero'
import HomeTournaments, { NextTournamentTicket } from '@/components/home/HomeTournaments'
import SectionHeader from '@/components/ui/SectionHeader'
import SegmentedControl from '@/components/ui/SegmentedControl'
import ErrorState from '@/components/ui/ErrorState'
import { getCurrentSeasonValue } from '@/utils/tournamentUtils'
import { formatSeason } from '@/utils/format'
import { resolveSiteBaseUrl, usePageMeta } from '@/hooks/usePageMeta'
import { cn } from '@/utils/cn'

const mapTeamsToSummaryData = (teams: HomePageTeam[]) =>
  teams.map((team) => ({
    team_id: team.id,
    team_name: team.name,
    logo: team.logo,
    region_name: team.region,
    total_points: team.points,
    position_change: team.change,
  }))

const CATEGORY_PATHS: Record<string, string> = {
  beach_mixed: '/ranking/beach-mixed',
  beach_women: '/ranking/beach-women',
  beach_open: '/ranking/beach-open',
  grass_mixed: '/ranking/grass-mixed',
  grass_women: '/ranking/grass-women',
  grass_open: '/ranking/grass-open',
}

const MODALITIES = [
  { key: 'beach_mixed', title: 'Playa Mixto', surface: 'beach' },
  { key: 'beach_women', title: 'Playa Women', surface: 'beach' },
  { key: 'beach_open', title: 'Playa Open', surface: 'beach' },
  { key: 'grass_mixed', title: 'Césped Mixto', surface: 'grass' },
  { key: 'grass_women', title: 'Césped Women', surface: 'grass' },
  { key: 'grass_open', title: 'Césped Open', surface: 'grass' },
] as const

type SurfaceTab = 'beach' | 'grass'

const EXPLORE_LINKS = [
  { to: '/equipos', title: 'Equipos', text: 'Explora todos los equipos participantes', icon: UsersRound },
  { to: '/campeonatos', title: 'Campeonatos', text: 'Consulta resultados y calendario', icon: Trophy },
  { to: '/regiones', title: 'Regiones', text: 'Descubre las regiones participantes', icon: MapPin },
  { to: '/glosario', title: 'Glosario', text: 'Los términos del ranking, explicados', icon: BookOpen },
]

const STALE = 5 * 60 * 1000

/** Tarjeta "top 5" mientras llegan sus datos. */
const SummaryCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised" aria-hidden="true">
    <div className="flex items-center justify-between px-5 pb-3 pt-4">
      <span className="h-4 w-28 animate-pulse rounded bg-surface-muted" />
      <span className="h-5 w-14 animate-pulse rounded-full bg-surface-muted" />
    </div>
    <div className="divide-y divide-line/60 border-t border-line/60">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3">
          <span className="h-7 w-7 animate-pulse rounded-full bg-surface-muted" />
          <span className="h-8 w-8 animate-pulse rounded-full bg-surface-muted" />
          <span className="h-3.5 flex-1 animate-pulse rounded bg-surface-muted" />
          <span className="h-3.5 w-12 animate-pulse rounded bg-surface-muted" />
        </div>
      ))}
    </div>
    <div className="h-11 border-t border-line/60" />
  </div>
)

const HomePage: React.FC = () => {
  const navigate = useNavigate()
  const [surfaceTab, setSurfaceTab] = useState<SurfaceTab>('beach')

  usePageMeta({
    title: 'Ranking FEDV',
    description: 'Ranking oficial de Ultimate Frisbee en España — clasificaciones, equipos y campeonatos de la FEDV.',
    ogUrl: `${resolveSiteBaseUrl()}/`,
  })

  // Cada bloque carga por su cuenta: la cabecera se pinta al instante y un
  // fallo en una sección no deja la portada entera en blanco.
  const seasonQuery = useQuery({
    queryKey: ['home', 'season'],
    queryFn: () => hybridRankingService.getMostRecentSeason(),
    staleTime: STALE,
  })
  const statsQuery = useQuery({
    queryKey: ['home', 'stats'],
    queryFn: () => homePageService.getMainStats(),
    staleTime: STALE,
  })
  const topQuery = useQuery({
    queryKey: ['home', 'top-teams'],
    queryFn: () => homePageService.getTopTeams(10),
    staleTime: STALE,
  })
  const categoriesQuery = useQuery({
    queryKey: ['home', 'top-by-category'],
    queryFn: async () => {
      const lists = await Promise.all(MODALITIES.map((m) => homePageService.getTopTeamsByCategory(m.key)))
      return Object.fromEntries(MODALITIES.map((m, i) => [m.key, lists[i]])) as Record<string, HomePageTeam[]>
    },
    staleTime: STALE,
  })
  const upcomingQuery = useQuery({
    queryKey: ['home', 'upcoming'],
    queryFn: () => homePageService.getUpcomingTournaments(4),
    staleTime: STALE,
  })
  const completedQuery = useQuery({
    queryKey: ['home', 'completed'],
    queryFn: () => homePageService.getCompletedTournaments(4),
    staleTime: STALE,
  })

  const season = formatSeason(seasonQuery.data || getCurrentSeasonValue())
  const nextTournament = upcomingQuery.data?.[0]

  return (
    <div className="min-h-screen">
      <HomeHero
        season={season}
        stats={statsQuery.data}
        statsLoading={statsQuery.isPending}
        topTeams={topQuery.data}
        topLoading={topQuery.isPending}
      />

      <div className="mx-auto max-w-7xl space-y-20 px-4 py-12 sm:space-y-24 sm:px-6 sm:py-16 lg:px-8">
        {/* Próximo campeonato + ranking actual */}
        <section aria-labelledby="home-ranking-title">
          {nextTournament && (
            <div className="mb-14 sm:mb-16">
              <NextTournamentTicket tournament={nextTournament} />
            </div>
          )}

          <SectionHeader
            id="home-ranking-title"
            eyebrow={`Temporada ${season}`}
            title="Ranking actual"
            description="Los cinco primeros de cada modalidad. Entra en cualquiera para ver la clasificación completa."
            action={
              <Link
                to="/ranking/resumen"
                className="group hidden min-h-[44px] items-center gap-1.5 text-sm font-semibold text-link hover:text-brand-strong sm:inline-flex"
              >
                Ver ranking completo
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mb-5 md:hidden">
            <SegmentedControl<SurfaceTab>
              ariaLabel="Superficie"
              value={surfaceTab}
              onChange={setSurfaceTab}
              fullWidth
              options={[
                { value: 'beach', label: 'Playa' },
                { value: 'grass', label: 'Césped' },
              ]}
            />
          </div>

          {categoriesQuery.isError ? (
            <div className="rounded-card border border-line/70 bg-surface">
              <ErrorState onRetry={() => categoriesQuery.refetch()} retrying={categoriesQuery.isFetching} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {MODALITIES.map((m) => (
                <div key={m.key} className={cn(m.surface !== surfaceTab && 'hidden md:block')}>
                  {categoriesQuery.isPending ? (
                    <SummaryCardSkeleton />
                  ) : (
                    <SummaryCard
                      title={m.title}
                      data={mapTeamsToSummaryData(categoriesQuery.data?.[m.key] || [])}
                      category={m.key}
                      onViewFull={(category) => navigate(CATEGORY_PATHS[category] || '/ranking/resumen')}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex justify-center sm:hidden">
            <Link
              to="/ranking/resumen"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-link"
            >
              Ver ranking completo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Campeonatos */}
        <section aria-labelledby="home-tournaments-title">
          <SectionHeader
            id="home-tournaments-title"
            eyebrow="Calendario"
            title="Campeonatos"
            description="Consulta los campeonatos próximos y pasados"
            action={
              <Link
                to="/campeonatos"
                className="group hidden min-h-[44px] items-center gap-1.5 text-sm font-semibold text-link hover:text-brand-strong sm:inline-flex"
              >
                Ver todos los campeonatos
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            }
          />
          <HomeTournaments
            upcoming={{
              tournaments: upcomingQuery.data,
              loading: upcomingQuery.isPending,
              error: upcomingQuery.isError,
              onRetry: () => upcomingQuery.refetch(),
            }}
            past={{
              tournaments: completedQuery.data,
              loading: completedQuery.isPending,
              error: completedQuery.isError,
              onRetry: () => completedQuery.refetch(),
            }}
          />
        </section>

        <RankingOnboarding />

        {/* Explora */}
        <nav aria-label="Explora" className="border-t border-line/70 pt-12">
          <p className="eyebrow mb-5">Explora</p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {EXPLORE_LINKS.map(({ to, title, text, icon: Icon }) => (
              <li key={to} data-reveal>
                <Link
                  to={to}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-line/70 bg-surface px-4 py-4 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-link transition-colors group-hover:bg-primary-600 group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display font-semibold text-content">{title}</span>
                    <span className="block text-sm text-content-muted">{text}</span>
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-content-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-link"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

export default HomePage
