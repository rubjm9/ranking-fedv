import React from 'react'
import { ArrowRight } from 'lucide-react'
import TeamLogo from '@/components/ui/TeamLogo'
import RankingTeamLink from '@/components/ranking/RankingTeamLink'
import ChangeIndicator from '@/components/ranking/ChangeIndicator'
import { PositionMark, SurfaceBadge } from '@/components/ui/Badges'
import { formatPoints } from '@/utils/rankingCalculations'
import { cn } from '@/utils/cn'

export const getCategoryShortName = (category: string) => {
  const names: Record<string, string> = {
    beach_mixed: 'Playa Mixto',
    beach_women: 'Playa Women',
    beach_open: 'Playa Open',
    grass_mixed: 'Césped Mixto',
    grass_women: 'Césped Women',
    grass_open: 'Césped Open',
  }
  return names[category] || category
}

interface SummaryCardProps {
  title: string
  data: any[]
  category: string
  onViewFull: (category: string) => void
  /** Heredadas: el aspecto ahora lo resuelven PositionMark y ChangeIndicator. */
  getRankIcon?: (position: number) => React.ReactNode
  getChangeIcon?: (change: number) => React.ReactNode
  getChangeText?: (change: number) => string
}

/** Tarjeta "top 5" de una modalidad, usada en el resumen del ranking y en la portada. */
const SummaryCard: React.FC<SummaryCardProps> = ({ title, data, category, onViewFull }) => {
  const top5 = data?.slice(0, 5) || []
  const surface = category.startsWith('beach') ? 'BEACH' : category.startsWith('grass') ? 'GRASS' : null

  const rows = top5.map((team, index) => {
    const currentPosition = index + 1
    const change =
      team.position_change !== undefined
        ? team.position_change
        : team.ranking_position
          ? team.ranking_position - currentPosition
          : 0
    return { ...team, change }
  })

  return (
    <article
      data-reveal
      className="group/card flex h-full flex-col overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised transition-[box-shadow,border-color] duration-300 hover:border-line-strong hover:shadow-lifted"
    >
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
        <h3 className="font-display text-base font-bold tracking-tight text-content">{title}</h3>
        {surface && <SurfaceBadge surface={surface} />}
      </header>

      {rows.length === 0 ? (
        <p className="flex-1 px-5 pb-5 text-sm text-content-subtle">Todavía no hay equipos en esta modalidad.</p>
      ) : (
        <ol className="flex-1 divide-y divide-line/60 border-t border-line/60">
          {rows.map((team, index) => (
            <li
              key={team.team_id}
              className={cn(
                'flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-surface-muted/60',
                index === 0 && 'bg-gradient-to-r from-gold-subtle/50 to-transparent'
              )}
            >
              <PositionMark position={index + 1} size="sm" />
              <TeamLogo name={team.team_name} logo={team.logo} size="sm" />
              <RankingTeamLink
                team={team}
                className="min-w-0 flex-1 truncate text-sm font-semibold text-content transition-colors hover:text-link"
              >
                {team.team_name}
              </RankingTeamLink>
              <ChangeIndicator change={team.change} />
              <span className="num w-16 text-right text-sm font-semibold text-content">
                {formatPoints(team.total_points ?? 0, 1)}
              </span>
            </li>
          ))}
        </ol>
      )}

      <button
        type="button"
        onClick={() => onViewFull(category)}
        className="flex min-h-[44px] items-center justify-between gap-2 border-t border-line/60 px-5 text-sm font-semibold text-link transition-colors hover:bg-surface-muted/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
      >
        Ver ranking completo
        <ArrowRight className="h-4 w-4 transition-transform group-hover/card:translate-x-0.5" aria-hidden="true" />
      </button>
    </article>
  )
}

export default SummaryCard
