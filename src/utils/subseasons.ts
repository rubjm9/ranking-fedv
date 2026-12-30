/**
 * Reglas de cierre de subtemporadas, sin acceso a datos.
 *
 * «Publicadas» es un mapa temporada → última subtemporada cerrada (1-4). Las
 * temporadas sin ningún cierre no aparecen.
 */
import {
  SUBSEASON_BY_SURFACE,
  getSeasonStartYear,
  getWeightsFromReferenceSeason,
  type RankingSurface,
  type Subupdate,
} from './coefficientCalculator'

export type PublishedSeasons = ReadonlyMap<string, Subupdate>

export const SUBSEASON_NAMES: Record<Subupdate, string> = {
  1: 'Playa mixto',
  2: 'Playa open/women',
  3: 'Césped mixto',
  4: 'Césped open/women',
}

/** Subtemporada de un campeonato, o `null` si no puntúa en ninguna modalidad (indoor). */
export const getSubseasonFromTournament = (surface: string, category: string): Subupdate | null =>
  SUBSEASON_BY_SURFACE[`${surface}_${category}`.toLowerCase() as RankingSurface] ?? null

const byMostRecent = (a: string, b: string) => getSeasonStartYear(b) - getSeasonStartYear(a)

/** Temporada más reciente con al menos una subtemporada cerrada. */
export const getLatestPublishedSeason = (published: PublishedSeasons): string | null =>
  [...published.keys()].sort(byMostRecent)[0] ?? null

/**
 * Última subtemporada cerrada de una temporada (0 = ninguna). Una temporada
 * antigua sin rankings guardados, por ejemplo recién importada, se da por
 * terminada si ya hay otra posterior publicada.
 */
export const getLastClosedSubseason = (season: string, published: PublishedSeasons): Subupdate | 0 => {
  const last = published.get(season)
  if (last) return last
  const latest = getLatestPublishedSeason(published)
  return latest && getSeasonStartYear(season) < getSeasonStartYear(latest) ? 4 : 0
}

export const isSurfaceClosed = (
  surface: RankingSurface,
  season: string,
  published: PublishedSeasons
): boolean => SUBSEASON_BY_SURFACE[surface] <= getLastClosedSubseason(season, published)

/**
 * Última temporada que cuenta al 100 % en una modalidad cuando se mira el
 * ranking de `season`: la propia si ya se cerró su subtemporada; si no, la
 * anterior cerrada más reciente. Sin información de cierres se respeta `season`.
 */
export const resolveSurfaceReferenceSeason = (
  surface: RankingSurface,
  season: string,
  published: PublishedSeasons
): string => {
  if (isSurfaceClosed(surface, season, published)) return season
  const year = getSeasonStartYear(season)
  return (
    [...published.keys()]
      .filter((s) => getSeasonStartYear(s) < year && isSurfaceClosed(surface, s, published))
      .sort(byMostRecent)[0] ?? season
  )
}

/** Peso único de una temporada o, si depende de la modalidad, el rango. */
export type SeasonWeight = number | { min: number; max: number }

const formatNumber = (value: number) => String(value).replace('.', ',')

/** «×0,8» o, si el peso depende de la modalidad, «×0,8–1». */
export const formatWeight = (weight: SeasonWeight): string =>
  typeof weight === 'number'
    ? `×${formatNumber(weight)}`
    : `×${formatNumber(weight.min)}–${formatNumber(weight.max)}`

export interface RankingWindow {
  /** Temporadas que aportan puntos, de más reciente a más antigua. */
  seasons: string[]
  weights: SeasonWeight[]
  weightOf: (surface: string, season: string) => number
}

/** Ventana de temporadas y pesos de un ranking que suma varias modalidades. */
export const getRankingWindow = (
  surfaces: readonly string[],
  season: string,
  published: PublishedSeasons
): RankingWindow => {
  const bySurface = new Map(
    surfaces.map((surface) => [
      surface,
      getWeightsFromReferenceSeason(
        resolveSurfaceReferenceSeason(surface as RankingSurface, season, published)
      ),
    ])
  )
  const weightOf = (surface: string, s: string) => bySurface.get(surface)?.[s] ?? 0
  const seasons = [...new Set([...bySurface.values()].flatMap((w) => Object.keys(w)))].sort(byMostRecent)
  const weights = seasons.map((s): SeasonWeight => {
    const values = surfaces.map((surface) => weightOf(surface, s))
    const min = Math.min(...values)
    const max = Math.max(...values)
    return min === max ? min : { min, max }
  })
  return { seasons, weights, weightOf }
}

export interface SeasonContribution {
  base_points: number
  weighted_points: number
  /** Peso efectivo: si las modalidades pesan distinto, la media ponderada por puntos. */
  coefficient: number
}

/** Aportación de una fila de `team_season_points` a un ranking de varias modalidades. */
export const getSeasonContribution = (
  row: Record<string, unknown>,
  surfaces: readonly string[],
  window: RankingWindow
): SeasonContribution => {
  let base = 0
  let weighted = 0
  surfaces.forEach((surface) => {
    const points = Number(row[`${surface}_points`]) || 0
    base += points
    weighted += points * window.weightOf(surface, row.season as string)
  })
  return { base_points: base, weighted_points: weighted, coefficient: base > 0 ? weighted / base : 0 }
}

/**
 * Motivo por el que no se puede cerrar una subtemporada, o `null` si se puede.
 * El orden importa: cada cierre da por hecho que las anteriores ya cuentan.
 */
export const getCloseBlockReason = (
  subseason: Subupdate,
  season: string,
  published: PublishedSeasons
): string | null => {
  const closed = getLastClosedSubseason(season, published)
  if (subseason <= closed) return null
  if (subseason > closed + 1) {
    const next = (closed + 1) as Subupdate
    return `Antes hay que cerrar la subtemporada ${next} (${SUBSEASON_NAMES[next]}) de ${season}`
  }
  const year = getSeasonStartYear(season)
  const unfinished = [...published.entries()].find(
    ([s, last]) => getSeasonStartYear(s) < year && last < 4
  )
  if (unfinished) {
    const next = (unfinished[1] + 1) as Subupdate
    return `La temporada ${unfinished[0]} sigue abierta: falta cerrar la subtemporada ${next} (${SUBSEASON_NAMES[next]})`
  }
  return null
}

/**
 * Qué hay que recalcular tras cambiar un resultado de una subtemporada:
 * - `none`: sigue abierta y el cambio entrará al cerrarla.
 * - `subseason`: basta con recalcularla.
 * - `all`: su temporada está completa o hay otra posterior, así que el cambio
 *   también afecta a los coeficientes regionales o a rankings siguientes.
 */
export const getPendingRecalculation = (
  season: string,
  subseason: Subupdate,
  published: PublishedSeasons
): 'none' | 'subseason' | 'all' => {
  const closed = getLastClosedSubseason(season, published)
  if (subseason > closed) return 'none'
  return season === getLatestPublishedSeason(published) && closed < 4 ? 'subseason' : 'all'
}

/** Motivo por el que no se puede cerrar la temporada, o `null` si se puede. */
export const getCloseSeasonBlockReason = (season: string, published: PublishedSeasons): string | null => {
  const closed = getLastClosedSubseason(season, published)
  if (closed < 4) {
    const next = (closed + 1) as Subupdate
    return `Antes hay que cerrar la subtemporada ${next} (${SUBSEASON_NAMES[next]}) de ${season}`
  }
  return season === getLatestPublishedSeason(published)
    ? null
    : `La temporada ${season} ya terminó. Para corregirla hay que usar «Recalcular todo»`
}

/** Mes en que termina cada subtemporada; las tres últimas caen ya en el segundo año. */
const SUBSEASON_END: Record<Subupdate, { yearOffset: 0 | 1; monthDay: string }> = {
  1: { yearOffset: 0, monthDay: '12-31' },
  2: { yearOffset: 1, monthDay: '03-31' },
  3: { yearOffset: 1, monthDay: '06-15' },
  4: { yearOffset: 1, monthDay: '07-31' },
}

/** Fecha aproximada (AAAA-MM-DD) en la que termina una subtemporada. */
export const getSubseasonEndDate = (season: string, subseason: Subupdate): string => {
  const { yearOffset, monthDay } = SUBSEASON_END[subseason]
  return `${getSeasonStartYear(season) + yearOffset}-${monthDay}`
}
