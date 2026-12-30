/**
 * Coeficientes de antigüedad por subtemporada para el ranking global.
 * Solo las modalidades ya cerradas usan coeficiente x1 en la temporada en curso.
 */

export interface CoeffConfig {
  [surface: string]: {
    [season: string]: number
  }
}

export const ALL_RANKING_SURFACES = [
  'beach_mixed',
  'beach_open',
  'beach_women',
  'grass_mixed',
  'grass_open',
  'grass_women',
] as const

export type RankingSurface = (typeof ALL_RANKING_SURFACES)[number]

export type Subupdate = 1 | 2 | 3 | 4

export interface TeamSeasonPointsRow {
  team_id: string
  season: string
  beach_mixed_points?: number
  beach_open_points?: number
  beach_women_points?: number
  grass_mixed_points?: number
  grass_open_points?: number
  grass_women_points?: number
}

const formatSeason = (startYear: number): string =>
  `${startYear}-${String(startYear + 1).slice(-2)}`

/** Pesos por antigüedad: cada modalidad suma siempre cuatro temporadas (250 % en total). */
export const SEASON_WEIGHTS = [1.0, 0.8, 0.5, 0.2] as const

/** Subtemporada en la que se juega cada modalidad. */
export const SUBSEASON_BY_SURFACE: Record<RankingSurface, Subupdate> = {
  beach_mixed: 1,
  beach_open: 2,
  beach_women: 2,
  grass_mixed: 3,
  grass_open: 4,
  grass_women: 4,
}

export const getSeasonStartYear = (season: string): number => parseInt(season.split('-')[0], 10)

/** Pesos por temporada de una modalidad cuya última temporada contabilizada es `referenceSeason`. */
export const getWeightsFromReferenceSeason = (referenceSeason: string): Record<string, number> => {
  const year = getSeasonStartYear(referenceSeason)
  return Object.fromEntries(SEASON_WEIGHTS.map((weight, index) => [formatSeason(year - index), weight]))
}

/**
 * Temporadas necesarias para calcular un snapshot global de subtemporada.
 * Mientras quede alguna modalidad por cerrar, su ventana empieza una temporada antes.
 */
export const getSeasonsNeededForSubupdate = (
  subupdate: Subupdate,
  currentSeason: string
): string[] => {
  const currentYear = getSeasonStartYear(currentSeason)
  const maxOffset = subupdate < 4 ? 4 : 3
  return Array.from({ length: maxOffset + 1 }, (_, offset) => formatSeason(currentYear - offset))
}

/**
 * Temporadas necesarias para calcular todos los snapshots (1-4) de una temporada.
 */
export const getAllSeasonsNeededForSubupdates = (currentSeason: string): string[] =>
  getSeasonsNeededForSubupdate(1, currentSeason)

/**
 * Pesos por modalidad y temporada tras cerrar una subtemporada.
 *
 * Cada modalidad avanza por su cuenta: al cerrarse la suya, la temporada en
 * curso pasa a valer 1 y las anteriores bajan un escalón. Hasta entonces, su
 * último resultado (el de la temporada anterior) sigue valiendo 1.
 */
export const getCoefficientsForSubupdate = (
  subupdate: Subupdate,
  currentSeason: string
): CoeffConfig => {
  const previousSeason = formatSeason(getSeasonStartYear(currentSeason) - 1)
  return Object.fromEntries(
    ALL_RANKING_SURFACES.map((surface) => [
      surface,
      getWeightsFromReferenceSeason(
        SUBSEASON_BY_SURFACE[surface] <= subupdate ? currentSeason : previousSeason
      ),
    ])
  )
}

/** Ranking de una modalidad con la ventana de cuatro temporadas que acaba en `referenceSeason`. */
export const computeSurfaceRanking = (
  rows: TeamSeasonPointsRow[],
  surface: RankingSurface,
  referenceSeason: string
): Array<{ team_id: string; rank: number; points: number }> => {
  const weights = getWeightsFromReferenceSeason(referenceSeason)
  const totals = new Map<string, number>()
  rows.forEach((row) => {
    const points = (row[`${surface}_points`] || 0) * (weights[row.season] ?? 0)
    if (points > 0) totals.set(row.team_id, (totals.get(row.team_id) ?? 0) + points)
  })
  return [...totals.entries()]
    .map(([team_id, points]) => ({ team_id, points: parseFloat(points.toFixed(2)) }))
    .sort((a, b) => b.points - a.points)
    .map((team, index) => ({ ...team, rank: index + 1 }))
}

/**
 * Puntos globales ponderados de un equipo para una subtemporada (función pura, sin I/O).
 */
export const computeWeightedPointsForSubupdate = (
  teamPointsRows: TeamSeasonPointsRow[],
  teamId: string,
  subupdate: Subupdate,
  currentSeason: string
): number => {
  const coefficients = getCoefficientsForSubupdate(subupdate, currentSeason)
  const teamRows = teamPointsRows.filter((row) => row.team_id === teamId)
  let totalPoints = 0

  ALL_RANKING_SURFACES.forEach((surface) => {
    const surfaceCoeffs = coefficients[surface] || {}
    Object.entries(surfaceCoeffs).forEach(([season, coeff]) => {
      const row = teamRows.find((r) => r.season === season)
      const basePoints = row?.[`${surface}_points`] || 0
      if (basePoints > 0) {
        totalPoints += basePoints * coeff
      }
    })
  })

  return parseFloat(totalPoints.toFixed(2))
}

/**
 * Puntos globales de todos los equipos para una subtemporada (batch en memoria).
 */
export const computeAllTeamsGlobalPointsForSubupdate = (
  allRows: TeamSeasonPointsRow[],
  subupdate: Subupdate,
  currentSeason: string
): Map<string, number> => {
  const teamIds = new Set(allRows.map((row) => row.team_id))
  const result = new Map<string, number>()

  teamIds.forEach((teamId) => {
    const points = computeWeightedPointsForSubupdate(allRows, teamId, subupdate, currentSeason)
    if (points > 0) {
      result.set(teamId, points)
    }
  })

  return result
}
