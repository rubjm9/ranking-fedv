import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, LayoutGrid, Trophy } from 'lucide-react'
import { IconBeach, IconGrass } from '@/components/ui/SurfaceIcons'
import { cn } from '@/utils/cn'
import { RANKING_COMBINED, RANKING_GLOBAL, RANKING_MAIN, rankingPath } from '@/constants/rankingNav'

interface RankingMegaMenuProps {
  onClose: () => void
}

const SURFACE_STYLE = {
  beach: { icon: IconBeach, tone: 'text-playa', chip: 'bg-playa-subtle' },
  grass: { icon: IconGrass, tone: 'text-cesped', chip: 'bg-cesped-subtle' },
} as const

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'

/**
 * Menú del ranking. A la izquierda, lo importante: el ranking global y los seis
 * rankings reales, por superficie. A la derecha, más tenues, los combinados, que
 * son informativos. Debajo, el acceso al resumen de la temporada.
 */
const RankingMegaMenu: React.FC<RankingMegaMenuProps> = ({ onClose }) => {
  const { pathname } = useLocation()
  const current = pathname.split('/')[2]

  return (
    <div className="absolute left-0 top-full z-50 mt-3 w-[700px] origin-top-left animate-slide-up overflow-hidden rounded-[1.25rem] border border-line/70 bg-surface shadow-overlay">
      <div className="grid grid-cols-[1fr_15rem]">
        {/* Rankings principales */}
        <div className="p-4">
          <p className="eyebrow mb-3 px-1">Rankings principales</p>

          <Link
            to={rankingPath(RANKING_GLOBAL.slug)}
            onClick={onClose}
            aria-current={current === RANKING_GLOBAL.slug ? 'page' : undefined}
            className={cn(
              'group flex items-center gap-3 rounded-2xl p-3 transition-colors',
              focusRing,
              current === RANKING_GLOBAL.slug ? 'bg-primary-600 text-white shadow-raised' : 'bg-brand-subtle hover:bg-primary-100/70'
            )}
          >
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-raised',
                current === RANKING_GLOBAL.slug ? 'bg-white/15 text-white' : 'bg-surface text-accent-500'
              )}
            >
              <Trophy className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block font-display text-[0.9375rem] font-semibold', current === RANKING_GLOBAL.slug ? 'text-white' : 'text-content')}>
                {RANKING_GLOBAL.label}
              </span>
              <span className={cn('block text-xs', current === RANKING_GLOBAL.slug ? 'text-white/80' : 'text-content-subtle')}>
                {RANKING_GLOBAL.hint}
              </span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-60" />
          </Link>

          <div className="mt-4 grid grid-cols-2 gap-4">
            {RANKING_MAIN.map((group) => {
              const { icon: Icon, tone, chip } = SURFACE_STYLE[group.surface]
              return (
                <div key={group.surface}>
                  <p className={cn('mb-1.5 flex items-center gap-2 px-1 text-sm font-semibold', tone)}>
                    <span className={cn('flex h-6 w-6 items-center justify-center rounded-lg', chip)}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-content">{group.label}</span>
                  </p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = current === item.slug
                      return (
                        <li key={item.slug}>
                          <Link
                            to={rankingPath(item.slug)}
                            onClick={onClose}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'flex min-h-[40px] items-center rounded-xl px-3 text-[0.9375rem] font-medium transition-colors',
                              focusRing,
                              active
                                ? 'bg-primary-600 text-white shadow-raised'
                                : 'text-content-muted hover:bg-surface-muted hover:text-content'
                            )}
                          >
                            {item.label}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>

        {/* Rankings combinados: informativos */}
        <div className="border-l border-line/60 bg-surface-muted/60 p-4">
          <p className="eyebrow px-1">Combinados</p>
          <p className="mb-2 px-1 text-xs text-content-subtle">A modo informativo</p>
          <ul className="space-y-0.5">
            {RANKING_COMBINED.map((item) => {
              const active = current === item.slug
              return (
                <li key={item.slug}>
                  <Link
                    to={rankingPath(item.slug)}
                    onClick={onClose}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'block rounded-lg px-2.5 py-1.5 transition-colors',
                      focusRing,
                      active ? 'bg-primary-600 text-white' : 'hover:bg-surface'
                    )}
                  >
                    <span className={cn('block text-sm font-medium', active ? 'text-white' : 'text-content-muted')}>
                      {item.label}
                    </span>
                    <span className={cn('block text-xs', active ? 'text-white/80' : 'text-content-subtle')}>{item.hint}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <Link
        to="/ranking/resumen"
        onClick={onClose}
        aria-current={current === 'resumen' ? 'page' : undefined}
        className={cn(
          'group flex items-center justify-between gap-3 border-t border-line/60 px-5 py-3 text-sm font-medium transition-colors',
          focusRing,
          current === 'resumen' ? 'bg-brand-subtle text-brand-strong' : 'text-link hover:bg-surface-muted'
        )}
      >
        <span className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4" />
          Resumen de la temporada: líderes y destacados
        </span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  )
}

export default RankingMegaMenu
