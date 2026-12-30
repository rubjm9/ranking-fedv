import React, { useRef } from 'react'
import TeamLogo from '@/components/ui/TeamLogo'
import { PositionMark } from '@/components/ui/Badges'
import RankingTeamLink from '@/components/ranking/RankingTeamLink'
import PointsBreakdown from '@/components/ranking/PointsBreakdown'
import TotalBreakdown from '@/components/ranking/TotalBreakdown'
import RankingCardList from '@/components/ranking/RankingCardList'
import ChangeIndicator from '@/components/ranking/ChangeIndicator'
import type { ViewMode } from '@/hooks/useViewMode'
import { getTeamCityLabel } from '@/utils/teamNames'
import { formatSeason } from '@/utils/format'
import { useStaggerChildren } from '@/lib/motion'
import { cn } from '@/utils/cn'
import { formatWeight, type SeasonWeight } from '@/utils/subseasons'

interface RankingTableProps {
  teams: any[]
  seasons: string[]
  coefficients: SeasonWeight[]
  getSeasonPoints: (team: any, season: string) => number
  /** Puntos que aporta cada temporada al total, ya ponderados. */
  getSeasonWeightedPoints: (team: any, season: string) => number
  /** Se mantiene por compatibilidad; la posición se dibuja con `PositionMark`. */
  getRankIcon?: (position: number) => React.ReactNode
  getChangeIcon?: (change: number) => React.ReactNode
  getChangeText?: (change: number) => string
  rankingType: 'current' | 'historical' | 'clubs'
  viewMode: ViewMode
  /** Modalidades que suma cada celda, para el desglose por torneo. */
  modalities: string[]
}

const weightTitle = (weight: SeasonWeight) =>
  typeof weight === 'number'
    ? `Peso temporal: los puntos de esta temporada cuentan al ${Math.round(weight * 100)} %`
    : `Peso temporal según la modalidad: del ${Math.round(weight.min * 100)} al ${Math.round(weight.max * 100)} %. Cada una avanza al cerrarse su subtemporada`

/**
 * Tabla del ranking, compartida por la vista global y las de modalidad.
 * Posición, equipo y total mandan; las temporadas aportan el porqué.
 */
const RankingTable: React.FC<RankingTableProps> = ({
  teams,
  seasons,
  coefficients,
  getSeasonPoints,
  getSeasonWeightedPoints,
  getRankIcon,
  getChangeIcon,
  getChangeText,
  rankingType,
  viewMode,
  modalities,
}) => {
  const scopeRef = useRef<HTMLDivElement>(null)
  // Las filas entran en cascada al cambiar de modalidad, temporada o vista.
  useStaggerChildren(scopeRef, 'tbody tr, li[data-row]', [
    teams[0]?.team_id,
    teams.length > 10,
    seasons.join(),
    rankingType,
    viewMode,
  ])

  if (viewMode === 'cards') {
    return (
      <div ref={scopeRef}>
        <RankingCardList
          teams={teams}
          seasons={seasons}
          getSeasonPoints={getSeasonPoints}
          getSeasonWeightedPoints={getSeasonWeightedPoints}
          getRankIcon={getRankIcon}
          getChangeIcon={getChangeIcon}
          getChangeText={getChangeText}
          showCoefficients={rankingType !== 'historical'}
          showTeamsCount={rankingType === 'clubs'}
          modalities={modalities}
          coefficients={coefficients}
          weighted={rankingType !== 'historical'}
        />
      </div>
    )
  }

  const th = 'px-4 py-3 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-content-subtle'

  return (
    <div ref={scopeRef} className="data-table-wrapper">
      <table className="ranking-table-sticky w-full">
        <thead className="border-b border-line/70 bg-surface">
          <tr>
            <th className={cn(th, 'w-16 pl-5 text-left')}>
              <span className="sr-only">Posición</span>#
            </th>
            <th className={cn(th, 'text-left')}>Equipo</th>
            <th className={cn(th, 'w-20 text-center')}>
              <span title="Cambio de posición respecto a la temporada anterior">Cambio</span>
            </th>
            {seasons.map((season, index) => (
              <th key={season} className={cn(th, 'text-right')}>
                <span className="num block">{formatSeason(season)}</span>
                {rankingType !== 'historical' && (
                  <span
                    className="num mt-1 inline-block rounded-md bg-surface-muted px-1.5 py-px text-[0.6875rem] font-semibold normal-case tracking-normal text-content-muted"
                    title={weightTitle(coefficients[index] ?? 0)}
                  >
                    {formatWeight(coefficients[index] ?? 0)}
                  </span>
                )}
              </th>
            ))}
            <th className={cn(th, 'pr-5 text-right')}>{rankingType === 'historical' ? 'Total' : 'Puntos'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {teams.map((team, index) => {
            const position = index + 1
            const cambio = team.position_change || 0
            const cityLabel = getTeamCityLabel(team)

            return (
              <tr
                key={team.team_id}
                className={cn(
                  'group bg-surface transition-colors duration-150 hover:bg-surface-muted',
                  position <= 3 && 'bg-gradient-to-r from-brand-subtle/40 to-transparent'
                )}
              >
                <td className="whitespace-nowrap py-3.5 pl-5 pr-2">
                  <PositionMark position={position} />
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <TeamLogo name={team.team_name} logo={team.logo} size="sm" />
                    <div className="min-w-0">
                      <RankingTeamLink
                        team={team}
                        className="text-[0.9375rem] font-semibold text-content transition-colors hover:text-link"
                      >
                        {team.team_name}
                      </RankingTeamLink>
                      <div className="flex items-center gap-2 text-xs text-content-subtle">
                        {cityLabel && <span>{cityLabel}</span>}
                        {rankingType === 'clubs' && team.teams_count > 1 && (
                          <span className="font-medium text-link">{team.teams_count} equipos</span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-center">
                  <ChangeIndicator change={cambio} />
                </td>
                {seasons.map((season) => (
                  <td key={season} className="num whitespace-nowrap px-4 py-3.5 text-right text-sm text-content-muted">
                    <PointsBreakdown
                      teamIds={team.member_team_ids ?? [team.team_id]}
                      teamName={team.team_name}
                      season={season}
                      modalities={modalities}
                      regionId={team.region_id}
                      memberNames={team.member_team_names}
                      value={getSeasonPoints(team, season) || 0}
                    />
                  </td>
                ))}
                <td className="num whitespace-nowrap py-3.5 pl-4 pr-5 text-right">
                  <TotalBreakdown
                    teamName={team.team_name}
                    seasons={seasons}
                    coefficients={coefficients}
                    getSeasonPoints={(season) => getSeasonPoints(team, season)}
                    getSeasonWeightedPoints={(season) => getSeasonWeightedPoints(team, season)}
                    total={team.total_points || 0}
                    weighted={rankingType !== 'historical'}
                    className="font-display text-base font-bold text-content"
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default RankingTable
