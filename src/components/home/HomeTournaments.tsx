import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, CalendarX2, Trophy, UsersRound } from 'lucide-react'
import { SurfaceBadge, TypeBadge } from '@/components/ui/Badges'
import { ButtonLink } from '@/components/ui/Button'
import ErrorState from '@/components/ui/ErrorState'
import { categoryLabel } from '@/constants/labels'
import type { HomePageTournament } from '@/services/homePageService'
import { getTournamentPublicUrl } from '@/utils/publicUrls'
import { cn } from '@/utils/cn'

const parseDate = (iso?: string) => {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

const DateBlock: React.FC<{ iso?: string; tone?: 'brand' | 'muted'; size?: 'md' | 'lg' }> = ({
  iso,
  tone = 'muted',
  size = 'md',
}) => {
  const d = parseDate(iso)
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col items-center justify-center rounded-xl text-center',
        size === 'lg' ? 'h-[4.5rem] w-[4.5rem]' : 'h-14 w-14',
        tone === 'brand' ? 'bg-primary-600 text-white shadow-raised' : 'bg-surface-muted text-content'
      )}
      aria-hidden="true"
    >
      {d ? (
        <>
          <span
            className={cn(
              'text-[0.625rem] font-semibold uppercase tracking-[0.14em]',
              tone === 'brand' ? 'text-primary-100' : 'text-content-subtle'
            )}
          >
            {d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
          </span>
          <span className={cn('num font-display font-bold leading-none', size === 'lg' ? 'text-3xl' : 'text-xl')}>
            {d.getDate()}
          </span>
        </>
      ) : (
        <CalendarDays className="h-5 w-5" />
      )}
    </div>
  )
}

const longDate = (iso?: string) =>
  parseDate(iso)?.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) ??
  'Fecha por confirmar'

/** Banner tipo "entrada" con el próximo campeonato. */
export const NextTournamentTicket: React.FC<{ tournament: HomePageTournament }> = ({ tournament }) => (
  <Link
    to={getTournamentPublicUrl(tournament)}
    className="group relative flex flex-col gap-5 overflow-hidden rounded-card border border-line/70 bg-surface p-5 shadow-raised transition-[box-shadow,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 sm:flex-row sm:items-center sm:p-6"
  >
    {/* Troquel de la entrada */}
    <span
      className="pointer-events-none absolute bottom-0 top-0 hidden w-px border-l border-dashed border-line-strong/70 sm:left-[7.25rem] sm:block"
      aria-hidden="true"
    />
    <span
      className="pointer-events-none absolute -top-3 hidden h-6 w-6 rounded-full border border-line/70 bg-canvas sm:left-[calc(7.25rem-0.75rem)] sm:block"
      aria-hidden="true"
    />
    <span
      className="pointer-events-none absolute -bottom-3 hidden h-6 w-6 rounded-full border border-line/70 bg-canvas sm:left-[calc(7.25rem-0.75rem)] sm:block"
      aria-hidden="true"
    />
    <span
      className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-primary-500/[0.06] to-transparent"
      aria-hidden="true"
    />

    <div className="flex items-center gap-4 sm:w-[5.25rem] sm:justify-center">
      <DateBlock iso={tournament.startDate} tone="brand" size="lg" />
      <p className="eyebrow text-accent-600 dark:text-accent-400 sm:hidden">Próximo campeonato</p>
    </div>

    <div className="relative min-w-0 flex-1 sm:pl-6">
      <p className="eyebrow hidden text-accent-600 dark:text-accent-400 sm:block">Próximo campeonato</p>
      <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-content sm:text-2xl">{tournament.name}</h3>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-content-muted">
        <TypeBadge type={tournament.type} />
        {tournament.surface && <SurfaceBadge surface={tournament.surface} />}
        {tournament.category && (
          <span className="badge bg-surface-muted text-content-muted">{categoryLabel(tournament.category)}</span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 text-content-subtle" aria-hidden="true" />
          {longDate(tournament.startDate)}
        </span>
      </div>
    </div>

    <span className="btn-primary relative shrink-0 self-start sm:self-center">
      Ver detalles
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </span>
  </Link>
)

interface ListProps {
  title: string
  tournaments?: HomePageTournament[]
  loading: boolean
  error: boolean
  onRetry: () => void
  variant: 'upcoming' | 'past'
}

const TournamentList: React.FC<ListProps> = ({ title, tournaments, loading, error, onRetry, variant }) => (
  <div
    className="flex flex-col overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised"
  >
    <div className="flex items-center gap-2.5 border-b border-line/60 px-5 py-4">
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-lg',
          variant === 'upcoming' ? 'bg-brand-subtle text-brand-strong' : 'bg-gold-subtle text-gold'
        )}
        aria-hidden="true"
      >
        {variant === 'upcoming' ? <CalendarDays className="h-4 w-4" /> : <Trophy className="h-4 w-4" />}
      </span>
      <h3 className="font-display text-base font-bold tracking-tight text-content">{title}</h3>
    </div>

    {error ? (
      <ErrorState compact onRetry={onRetry} />
    ) : loading ? (
      <ul className="divide-y divide-line/60" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="flex items-center gap-4 px-5 py-4" aria-hidden="true">
            <span className="h-14 w-14 animate-pulse rounded-xl bg-surface-muted" />
            <span className="flex-1 space-y-2">
              <span className="block h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
              <span className="block h-3 w-1/3 animate-pulse rounded bg-surface-muted" />
            </span>
          </li>
        ))}
      </ul>
    ) : !tournaments || tournaments.length === 0 ? (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-10 text-center">
        <CalendarX2 className="h-6 w-6 text-content-subtle" aria-hidden="true" />
        <p className="text-sm text-content-subtle">
          {variant === 'upcoming'
            ? 'No hay campeonatos próximos programados.'
            : 'Todavía no hay campeonatos finalizados esta temporada.'}
        </p>
      </div>
    ) : (
      <ul className="divide-y divide-line/60">
        {tournaments.map((t) => (
          <li key={t.id}>
            <Link
              to={getTournamentPublicUrl(t)}
              className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-muted/60 focus:outline-none focus-visible:bg-surface-muted"
            >
              <DateBlock iso={t.startDate} tone={variant === 'upcoming' ? 'brand' : 'muted'} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-content transition-colors group-hover:text-link">{t.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-subtle">
                  <TypeBadge type={t.type} className="py-0" />
                  {t.surface && <SurfaceBadge surface={t.surface} className="py-0" />}
                  {t.teams > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <UsersRound className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.teams} equipos
                    </span>
                  )}
                </div>
              </div>
              <span
                className={cn(
                  'hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex',
                  variant === 'upcoming' ? 'bg-brand-subtle text-brand-strong' : 'bg-surface-muted text-content-muted'
                )}
              >
                {variant === 'upcoming' ? 'Próximo' : 'Finalizado'}
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-content-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-link"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    )}
  </div>
)

interface HomeTournamentsProps {
  upcoming: Omit<ListProps, 'title' | 'variant'>
  past: Omit<ListProps, 'title' | 'variant'>
}

/** Bloque de campeonatos de la portada: próximos y pasados, con un único "Ver todos". */
const HomeTournaments: React.FC<HomeTournamentsProps> = ({ upcoming, past }) => (
  <>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <TournamentList title="Próximos campeonatos" variant="upcoming" {...upcoming} />
      <TournamentList title="Campeonatos pasados" variant="past" {...past} />
    </div>
    <div className="mt-6 flex justify-center sm:hidden">
      <ButtonLink to="/campeonatos" variant="secondary" iconRight={ArrowRight}>
        Ver todos los campeonatos
      </ButtonLink>
    </div>
  </>
)

export default HomeTournaments
