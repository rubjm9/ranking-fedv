import React from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'
import Tooltip from './Tooltip'

interface StatTileProps {
  label: string
  value: React.ReactNode
  /** Línea secundaria: equipo, unidad o contexto. */
  detail?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  /** Explicación del indicador, en un tooltip junto a la etiqueta. */
  hint?: string
  to?: string
  /** Acento de color del icono. */
  tone?: 'brand' | 'accent' | 'gold' | 'up' | 'playa' | 'cesped'
  loading?: boolean
  className?: string
}

const TONE: Record<NonNullable<StatTileProps['tone']>, string> = {
  brand: 'bg-brand-subtle text-brand-strong',
  accent: 'bg-accent-50 text-accent-600 dark:bg-accent-950/60 dark:text-accent-300',
  gold: 'bg-gold-subtle text-gold',
  up: 'bg-success-subtle text-up',
  playa: 'bg-playa-subtle text-playa',
  cesped: 'bg-cesped-subtle text-cesped',
}

/** Tesela de indicador: etiqueta, cifra y contexto. Sustituye a StatsBlock y StatsCard. */
const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  detail,
  icon: Icon,
  hint,
  to,
  tone = 'brand',
  loading,
  className,
}) => {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="eyebrow truncate">{label}</span>
          {hint && <Tooltip content={hint} className="-my-3.5 -ml-2.5" />}
        </span>
        {Icon && (
          <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', TONE[tone])}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <div className="h-6 w-3/4 animate-pulse rounded-md bg-surface-muted" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
        </div>
      ) : (
        <>
          <div className="num mt-2.5 truncate font-display text-xl font-bold leading-tight tracking-tight text-content">
            {value}
          </div>
          {detail && <div className="num mt-1 truncate text-xs text-content-subtle">{detail}</div>}
        </>
      )}
    </>
  )

  const base = 'block min-w-0 rounded-2xl border border-line/70 bg-surface p-4 shadow-raised'
  if (to) {
    return (
      <Link
        to={to}
        className={cn(
          base,
          'transition-[box-shadow,transform,border-color] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
          className
        )}
      >
        {body}
      </Link>
    )
  }
  return <div className={cn(base, className)}>{body}</div>
}

export default StatTile
