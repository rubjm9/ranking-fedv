import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Check } from 'lucide-react'
import { useNextStep } from '@/hooks/useNextStep'
import { SUBSEASON_NAMES } from '@/utils/subseasons'
import type { Subupdate } from '@/utils/coefficientCalculator'
import { cn } from '@/utils/cn'
import RankingStaleBanner from './RankingStaleBanner'

interface NextStepCardProps {
  /** En «Temporadas y ranking» los botones ya están debajo. */
  onSeasonsPage?: boolean
}

const formatDay = (date: string) =>
  new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })

/** «Qué toca ahora»: por dónde va la temporada y cuál es el siguiente paso. */
const NextStepCard: React.FC<NextStepCardProps> = ({ onSeasonsPage = false }) => {
  const { data, isLoading, isError } = useNextStep()

  if (isLoading) {
    return (
      <div className="card animate-pulse space-y-4" aria-busy="true" aria-label="Cargando qué toca ahora">
        <div className="h-5 w-48 rounded bg-line" />
        <div className="h-10 rounded-xl bg-line" />
        <div className="h-16 rounded-xl bg-line" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="card">
        <p className="text-sm text-content-muted">
          No se ha podido comprobar qué toca ahora. Recarga la página o consulta la{' '}
          <Link to="/admin/guia" className="font-medium text-link underline">
            guía del panel
          </Link>
          .
        </p>
      </div>
    )
  }

  const { monitor, step } = data
  const stages = [
    ...([1, 2, 3, 4] as Subupdate[]).map((id) => ({
      label: SUBSEASON_NAMES[id],
      done: monitor.subseasonClosed[id],
      current: step.subseason === id,
    })),
    { label: 'Cierre de temporada', done: monitor.seasonClosed, current: step.kind === 'close-season' },
  ]
  const action = onSeasonsPage && step.action?.href === '/admin/seasons' ? undefined : step.action

  return (
    <section className="card" aria-labelledby="next-step-heading">
      <RankingStaleBanner embedded />

      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="next-step-heading" className="text-sm font-medium text-content-muted">
          Qué toca ahora · Temporada {step.season}
        </h2>
        <Link
          to="/admin/guia"
          className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-link hover:text-brand-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Guía del panel
        </Link>
      </div>

      <ol className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-5" aria-label="Pasos de la temporada">
        {stages.map((stage, index) => (
          <li
            key={stage.label}
            aria-current={stage.current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm',
              stage.done
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                : stage.current
                  ? 'border-primary-500 bg-brand-subtle font-semibold text-content'
                  : 'border-line text-content-muted'
            )}
          >
            {stage.done ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <span className="shrink-0 tabular-nums" aria-hidden="true">
                {index + 1}.
              </span>
            )}
            <span>{stage.label}</span>
            <span className="sr-only">
              {stage.done ? '(cerrada)' : stage.current ? '(paso actual)' : '(pendiente)'}
            </span>
          </li>
        ))}
      </ol>

      <h3 className="text-xl font-semibold text-content">{step.title}</h3>
      <p className="mt-1 max-w-3xl text-content-muted">{step.description}</p>

      {step.tournaments.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
          {step.tournaments.map((tournament) => (
            <li key={tournament.id}>
              <Link
                to={`/admin/tournaments/${tournament.id}/edit`}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
              >
                <span className="font-medium text-content">{tournament.name}</span>
                <span className="inline-flex shrink-0 items-center gap-2 text-content-muted">
                  {tournament.date ? formatDay(tournament.date) : 'Sin fecha'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {action && (
        <Link to={action.href} className="btn-primary mt-4 inline-flex items-center gap-2">
          {action.label}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

export default NextStepCard
