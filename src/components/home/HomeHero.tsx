import React, { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { NAV_HERO_ATTR } from '@/hooks/useNavOverHero'
import { useHeroIntro } from '@/lib/motion'
import { ButtonLink } from '@/components/ui/Button'
import CountUp from '@/components/ui/CountUp'
import Tooltip from '@/components/ui/Tooltip'
import TeamLogo from '@/components/ui/TeamLogo'
import { PositionMark } from '@/components/ui/Badges'
import ChangeIndicator from '@/components/ranking/ChangeIndicator'
import { getTeamPublicUrl } from '@/services/apiService'
import { formatPoints } from '@/utils/rankingCalculations'
import type { HomePageStats, HomePageTeam } from '@/services/homePageService'

interface HomeHeroProps {
  season?: string
  stats?: HomePageStats
  statsLoading: boolean
  topTeams?: HomePageTeam[]
  topLoading: boolean
}

const STAT_ITEMS: { key: keyof HomePageStats; label: string; tooltip?: string }[] = [
  { key: 'totalTeams', label: 'Equipos activos' },
  { key: 'totalTournaments', label: 'Campeonatos' },
  { key: 'totalRegions', label: 'Regiones' },
  {
    key: 'averagePoints',
    label: 'Puntos promedio',
    tooltip: 'Media de puntos de todos los equipos en la clasificación vigente del ranking.',
  },
]

// es-ES no agrupa los números de 4 cifras por defecto; el resto del sitio sí ("6.004,9").
const formatStat = (n: number) =>
  Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)

/** Divide el titular en palabras enmascaradas para la entrada coreografiada. */
const SplitWords: React.FC<{ text: string; className?: string }> = ({ text, className }) => (
  <>
    {text.split(' ').map((word, i) => (
      <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
        <span data-hero-word className={`inline-block ${className ?? ''}`}>
          {word}
        </span>
        {i < text.split(' ').length - 1 && ' '}
      </span>
    ))}
  </>
)

/**
 * Héroe de la portada: titular, temporada en curso, accesos principales,
 * el top 5 del ranking general como "marcador vivo" y las cifras del sistema.
 */
const HomeHero: React.FC<HomeHeroProps> = ({ season, stats, statsLoading, topTeams, topLoading }) => {
  const ref = useRef<HTMLDivElement>(null)
  useHeroIntro(ref)
  const top = (topTeams || []).slice(0, 5)

  return (
    <section
      ref={ref}
      {...{ [NAV_HERO_ATTR]: '' }}
      className="hero-mesh grain relative overflow-hidden text-white"
      aria-labelledby="home-hero-title"
    >
      <div className="hero-dots absolute inset-0" aria-hidden="true" />
      <div data-hero-glow aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="hero-arc -right-48 -top-64 h-[44rem] w-[44rem]" />
        <span className="hero-arc -right-24 -top-40 h-[32rem] w-[32rem] border-accent-400/15" />
        <span className="hero-arc -bottom-[30rem] -left-64 h-[44rem] w-[44rem] border-white/[0.06]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 sm:pt-36 lg:px-8 lg:pb-16 lg:pt-40">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p data-hero-item className="eyebrow mb-5 flex items-center gap-2 text-accent-300">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-400 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-400" />
              </span>
              {season ? `Temporada ${season}` : 'Temporada en curso'}
            </p>
            <h1
              id="home-hero-title"
              className="font-display text-[clamp(3rem,9vw,6.25rem)] font-bold leading-[0.95] tracking-[-0.035em]"
            >
              <SplitWords text="Ranking" /> <SplitWords text="FEDV" className="text-accent-400" />
            </h1>
            <p data-hero-item className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300 sm:text-xl">
              Sistema oficial de ranking de Ultimate Frisbee en España, de la Federación Española de Disco Volador
              (FEDV).
            </p>
            <div data-hero-item className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/ranking/resumen" variant="accent" size="lg" iconRight={ArrowRight}>
                Ver ranking completo
              </ButtonLink>
              <ButtonLink
                to="/equipos"
                variant="outline"
                size="lg"
                className="border-white/20 bg-white/[0.04] text-white hover:border-white/40 hover:bg-white/10 hover:text-white"
              >
                Explorar equipos
              </ButtonLink>
            </div>
          </div>

          {/* Marcador: top 5 del ranking general */}
          <div data-hero-item className="relative">
            <div
              className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-primary-500/25 via-transparent to-accent-500/20 blur-2xl"
              aria-hidden="true"
            />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.06] shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] ring-1 ring-inset ring-white/5 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
                <div>
                  <p className="eyebrow text-slate-400">Top 5</p>
                  <p className="font-display text-base font-semibold text-white">Ranking general</p>
                </div>
                <Link
                  to="/ranking/general"
                  className="group inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-sm font-semibold text-accent-300 transition-colors hover:text-accent-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                >
                  Ver todo
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
              <ol className="divide-y divide-white/[0.07]">
                {topLoading &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <li key={i} className="flex items-center gap-3 px-5 py-3" aria-hidden="true">
                      <span className="h-7 w-7 animate-pulse rounded-full bg-white/10" />
                      <span className="h-8 w-8 animate-pulse rounded-full bg-white/10" />
                      <span className="h-3.5 flex-1 animate-pulse rounded bg-white/10" />
                      <span className="h-3.5 w-14 animate-pulse rounded bg-white/10" />
                    </li>
                  ))}
                {!topLoading && top.length === 0 && (
                  <li className="px-5 py-10 text-center text-sm text-slate-400">
                    El ranking de esta temporada aún no está disponible.
                  </li>
                )}
                {top.map((team, i) => (
                  <li key={team.id}>
                    <Link
                      to={getTeamPublicUrl({ id: team.id })}
                      className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.05] focus:outline-none focus-visible:bg-white/[0.07]"
                    >
                      <PositionMark position={team.currentRank || i + 1} size="sm" className="ring-0" />
                      <TeamLogo name={team.name} logo={team.logo} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white group-hover:text-accent-200">
                          {team.name}
                        </span>
                        <span className="block truncate text-xs text-slate-400">{team.region}</span>
                      </span>
                      <ChangeIndicator change={team.change} className="hidden sm:inline-flex" />
                      <span className="num w-[4.5rem] text-right font-display text-sm font-bold text-white">
                        {formatPoints(team.points, 1)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Cifras del sistema */}
        <dl
          data-hero-item
          className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:mt-16 lg:grid-cols-4"
        >
          {STAT_ITEMS.map((item) => (
            <div key={item.key} className="flex flex-col bg-slate-950/40 px-5 py-5 backdrop-blur sm:px-6">
              <dt className="flex items-center gap-1 text-xs font-medium uppercase tracking-[0.12em] text-slate-400">
                {item.label}
                {item.tooltip && <Tooltip content={item.tooltip} variant="onDark" className="-my-3 -ml-2" />}
              </dt>
              <dd className="mt-auto pt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {statsLoading || !stats ? (
                  <span className="inline-block h-9 w-20 animate-pulse rounded-lg bg-white/10 align-middle" />
                ) : (
                  <CountUp value={stats[item.key]} format={formatStat} className="num" />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export default HomeHero
