import React from 'react'
import { cn } from '@/utils/cn'
import { surfaceLabel, categoryLabel, tournamentTypeLabel } from '@/constants/labels'
import { medalFor } from '@/utils/format'

export const SurfaceBadge: React.FC<{ surface?: string | null; className?: string }> = ({ surface, className }) => {
  const s = (surface || '').toUpperCase()
  return (
    <span
      className={cn(
        'badge',
        s === 'BEACH' ? 'bg-playa-subtle text-playa' : s === 'GRASS' ? 'bg-cesped-subtle text-cesped' : 'bg-surface-muted text-content-muted',
        className
      )}
    >
      <span
        className={cn('h-1.5 w-1.5 rounded-full', s === 'BEACH' ? 'bg-playa' : s === 'GRASS' ? 'bg-cesped' : 'bg-content-subtle')}
        aria-hidden="true"
      />
      {surfaceLabel(s)}
    </span>
  )
}

export const CategoryBadge: React.FC<{ category?: string | null; className?: string }> = ({ category, className }) => (
  <span className={cn('badge bg-surface-muted text-content-muted ring-1 ring-inset ring-line/70', className)}>
    {categoryLabel((category || '').toUpperCase())}
  </span>
)

export const TypeBadge: React.FC<{ type?: string | null; className?: string }> = ({ type, className }) => (
  <span
    className={cn(
      'badge',
      type === 'CE1'
        ? 'bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-200 dark:bg-accent-950/60 dark:text-accent-300 dark:ring-accent-800'
        : type === 'CE2'
          ? 'bg-brand-subtle text-brand-strong'
          : 'bg-surface-muted text-content-muted',
      className
    )}
  >
    {tournamentTypeLabel(type)}
  </span>
)

const MEDAL_CLS = {
  gold: 'bg-gradient-to-b from-[#fde68a] to-[#f59e0b] text-[#5a3a00] shadow-[0_0_0_1px_rgb(180_83_9/0.25),0_2px_6px_-1px_rgb(245_158_11/0.5)]',
  silver: 'bg-gradient-to-b from-[#f1f5f9] to-[#94a3b8] text-[#1e293b] shadow-[0_0_0_1px_rgb(71_85_105/0.25),0_2px_6px_-1px_rgb(100_116_139/0.4)]',
  bronze: 'bg-gradient-to-b from-[#fed7aa] to-[#c2410c] text-[#431407] shadow-[0_0_0_1px_rgb(154_52_18/0.3),0_2px_6px_-1px_rgb(194_65_12/0.45)]',
}

/** Posición en la clasificación: medalla para el podio, número sobrio para el resto. */
export const PositionMark: React.FC<{ position?: number | null; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  position,
  size = 'md',
  className,
}) => {
  const medal = medalFor(position)
  const dims = size === 'lg' ? 'h-11 w-11 text-lg' : size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm'
  if (medal) {
    return (
      <span
        className={cn('num inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold', dims, MEDAL_CLS[medal], className)}
        aria-label={`Posición ${position}`}
      >
        {position}
      </span>
    )
  }
  return (
    <span
      className={cn('num inline-flex shrink-0 items-center justify-center font-display font-semibold text-content-muted', dims, className)}
      aria-label={position != null ? `Posición ${position}` : undefined}
    >
      {position ?? '—'}
    </span>
  )
}
