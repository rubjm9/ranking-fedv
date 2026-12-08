import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, LayoutGrid, Trophy } from 'lucide-react'
import { IconBeach, IconGrass } from '@/components/ui/SurfaceIcons'
import { cn } from '@/utils/cn'
import {
  CATEGORY_AXES,
  CATEGORY_AXIS_LABEL,
  RANKING_SLUG_MATRIX,
  SurfaceAxis,
  rankingPath,
} from '@/constants/rankingNav'

interface RankingMegaMenuProps {
  onClose: () => void
}

const ROWS: { surface: SurfaceAxis; label: string; icon?: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { surface: 'beach', label: 'Playa', icon: IconBeach, tone: 'text-playa' },
  { surface: 'grass', label: 'Césped', icon: IconGrass, tone: 'text-cesped' },
  { surface: 'all', label: 'Ambas', tone: 'text-brand-strong' },
]

/**
 * Menú del ranking: los dos accesos principales arriba y, debajo, la matriz
 * superficie × categoría que también usa la barra de control del ranking.
 */
const RankingMegaMenu: React.FC<RankingMegaMenuProps> = ({ onClose }) => {
  const { pathname } = useLocation()
  const current = pathname.split('/')[2]

  return (
    <div className="absolute left-0 top-full z-50 mt-3 w-[600px] origin-top-left animate-slide-up overflow-hidden rounded-[1.25rem] border border-line/70 bg-surface p-2 shadow-overlay">
      <div className="grid grid-cols-2 gap-2">
        {[
          { to: '/ranking/resumen', icon: LayoutGrid, title: 'Resumen', desc: 'Líderes y destacados de la temporada' },
          { to: '/ranking/general', icon: Trophy, title: 'Ranking general', desc: 'Las seis modalidades sumadas' },
        ].map(({ to, icon: Icon, title, desc }) => (
          <Link
            key={to}
            to={to}
            onClick={onClose}
            className="group relative flex items-start gap-3 rounded-2xl bg-surface-muted/70 p-4 transition-colors hover:bg-brand-subtle"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-accent-500 shadow-raised">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-display text-[0.9375rem] font-semibold text-content">
                {title}
                <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
              </span>
              <span className="mt-0.5 block text-xs text-content-subtle">{desc}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-2 rounded-2xl border border-line/60 p-3">
        <div className="mb-1 grid grid-cols-[6.5rem_repeat(4,1fr)] gap-1 px-1">
          <span />
          {CATEGORY_AXES.map((c) => (
            <span key={c} className="eyebrow px-2 text-center">
              {CATEGORY_AXIS_LABEL[c]}
            </span>
          ))}
        </div>
        {ROWS.map(({ surface, label, icon: Icon, tone }) => (
          <div key={surface} className="grid grid-cols-[6.5rem_repeat(4,1fr)] items-center gap-1 px-1 py-0.5">
            <span className={cn('flex items-center gap-2 text-sm font-semibold', tone)}>
              {Icon ? <Icon className="h-4 w-4" /> : <span className="h-4 w-4" />}
              <span className="text-content">{label}</span>
            </span>
            {CATEGORY_AXES.map((c) => {
              const slug = RANKING_SLUG_MATRIX[surface][c]
              if (surface === 'all' && c === 'all') {
                return (
                  <span key={c} className="text-center text-xs text-content-subtle" aria-hidden="true">
                    —
                  </span>
                )
              }
              const active = current === slug
              return (
                <Link
                  key={c}
                  to={rankingPath(slug)}
                  onClick={onClose}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[38px] items-center justify-center rounded-xl px-2 text-[0.8125rem] font-medium transition-colors',
                    active
                      ? 'bg-primary-600 text-white shadow-raised'
                      : 'text-content-muted hover:bg-surface-muted hover:text-content'
                  )}
                >
                  {c === 'all' ? 'Combinado' : CATEGORY_AXIS_LABEL[c]}
                </Link>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

export default RankingMegaMenu
