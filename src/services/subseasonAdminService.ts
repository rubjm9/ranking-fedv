/**
 * Servicio para la administración de subtemporadas: listar torneos por subtemporada,
 * comprobar si tienen resultados y obtener última actualización de rankings.
 */

import { supabase } from './supabaseService'
import publishedSeasonsService from './publishedSeasonsService'
import { getCurrentSeasonValue, getYearFromSeason } from '@/utils/tournamentUtils'
import {
  SUBSEASON_NAMES,
  getCloseSeasonBlockReason,
  getLastClosedSubseason,
  getLatestPublishedSeason,
  getPendingRecalculation,
  getSubseasonFromTournament,
  type PublishedSeasons,
} from '@/utils/subseasons'

export type SubseasonId = 1 | 2 | 3 | 4

export interface TournamentMonitorItem {
  id: string
  name: string
  type: string
  hasPositions: boolean
  /** Para tabla: superficie (BEACH/GRASS) */
  surface?: string
  /** Para tabla: categoría (MIXED/OPEN/WOMEN) */
  category?: string
  /** Número de posiciones/equipos */
  positionCount?: number
  /** Último día del campeonato, o el primero si no se sabe */
  date?: string | null
}

/** Un torneo con clave surface+category (y regionId si REGIONAL) para la tabla por celdas */
export interface TournamentCellItem {
  id: string
  name: string
  type: string
  surface: string
  category: string
  positionCount: number
  /** Para filas REGIONAL: id de la región del torneo */
  regionId: string | null
  /** Opcional: nombre de la región */
  regionName?: string | null
}

export interface SubseasonBlock {
  id: SubseasonId
  label: string
  tournaments: TournamentMonitorItem[]
}

/** Fuentes de timestamp usadas para diagnosticar la última actividad de ranking */
export interface RankingTimestampInfo {
  season: string
  rankingsCalculatedAt: string | null
  rankingsUpdatedAt: string | null
  pointsLastUpdated: string | null
  pointsUpdatedAt: string | null
  /** MAX(calculated_at, updated_at) en team_season_rankings — reconstrucción del ranking público */
  lastRankingRebuild: string | null
  /** MAX(last_updated, updated_at) en team_season_points — recálculo de puntos base */
  lastPointsUpdate: string | null
  /** La más reciente de todas las fuentes anteriores (para mostrar en KPI) */
  lastUpdated: string | null
}

export interface SubseasonMonitorData {
  season: string
  subseasons: SubseasonBlock[]
  /** Torneos con surface/category para montar la tabla 6 columnas × tipos */
  flatTournaments: TournamentCellItem[]
  lastUpdated: string | null
  /** Última reconstrucción en team_season_rankings (puede ser anterior a lastUpdated) */
  lastRankingRebuild: string | null
  /** Último recálculo de puntos en team_season_points */
  lastPointsUpdate: string | null
  /** Por subtemporada: si ya está cerrada */
  subseasonClosed: Record<SubseasonId, boolean>
  /** Por subtemporada: si está cerrada pero aún se puede recalcular por separado */
  subseasonRecalculable: Record<SubseasonId, boolean>
  /** Motivo por el que no se puede cerrar la temporada, o null si se puede */
  closeSeasonBlockReason: string | null
  /** Si ya se cerró la temporada entera, con sus coeficientes regionales */
  seasonClosed: boolean
}

function pickLatestTimestamp(...dates: Array<string | null | undefined>): string | null {
  const valid = dates.filter((d): d is string => Boolean(d))
  if (valid.length === 0) return null
  return valid.reduce((latest, current) =>
    new Date(current).getTime() > new Date(latest).getTime() ? current : latest
  )
}

async function getMaxColumnTimestamp(
  table: 'team_season_rankings' | 'team_season_points',
  season: string,
  column: string
): Promise<string | null> {
  if (!supabase) return null

  const { data, error } = await supabase
    .from(table)
    .select(column)
    .eq('season', season)
    .not(column, 'is', null)
    .order(column, { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.warn(`[ranking-timestamp] Error leyendo ${table}.${column} (${season}):`, error.message)
    return null
  }

  const row = data as Record<string, string> | null
  return row?.[column] ?? null
}

/**
 * Obtiene la fecha más reciente de cada fuente de ranking para una temporada.
 * Usado por el dashboard y el monitor de subtemporadas.
 */
async function getRankingTimestampsForSeason(season: string): Promise<RankingTimestampInfo> {
  const [
    rankingsCalculatedAt,
    rankingsUpdatedAt,
    pointsLastUpdated,
    pointsUpdatedAt,
  ] = await Promise.all([
    getMaxColumnTimestamp('team_season_rankings', season, 'calculated_at'),
    getMaxColumnTimestamp('team_season_rankings', season, 'updated_at'),
    getMaxColumnTimestamp('team_season_points', season, 'last_updated'),
    getMaxColumnTimestamp('team_season_points', season, 'updated_at'),
  ])

  const lastRankingRebuild = pickLatestTimestamp(rankingsCalculatedAt, rankingsUpdatedAt)
  const lastPointsUpdate = pickLatestTimestamp(pointsLastUpdated, pointsUpdatedAt)
  const lastUpdated = pickLatestTimestamp(lastRankingRebuild, lastPointsUpdate)

  const info: RankingTimestampInfo = {
    season,
    rankingsCalculatedAt,
    rankingsUpdatedAt,
    pointsLastUpdated,
    pointsUpdatedAt,
    lastRankingRebuild,
    lastPointsUpdate,
    lastUpdated,
  }

  if (import.meta.env.DEV) {
    const rankingsStale =
      lastPointsUpdate &&
      lastRankingRebuild &&
      new Date(lastPointsUpdate).getTime() > new Date(lastRankingRebuild).getTime() + 60_000

    console.debug('[ranking-timestamp]', {
      ...info,
      rankingsStale,
      hint: rankingsStale
        ? 'Puntos más recientes que rankings: un cierre no terminó; hay que repetirlo'
        : undefined,
    })
  }

  return info
}

/**
 * Una temporada está cerrada cuando sus coeficientes regionales se calcularon
 * después de cerrar la última subtemporada. Las anteriores a la última publicada
 * se dan por cerradas.
 */
async function isSeasonClosed(season: string, published: PublishedSeasons): Promise<boolean> {
  if (!supabase || getLastClosedSubseason(season, published) < 4) return false
  if (season !== getLatestPublishedSeason(published)) return true

  const [coefficients, lastClosing] = await Promise.all([
    supabase
      .from('regional_coefficients')
      .select('appliedAt')
      .eq('season', season)
      .order('appliedAt', { ascending: false })
      .limit(1)
      .maybeSingle(),
    getMaxColumnTimestamp('team_season_points', season, 'subseason_ranks_calculated_at'),
  ])
  if (coefficients.error) throw coefficients.error
  if (!coefficients.data) return false
  return !lastClosing || new Date(coefficients.data.appliedAt) >= new Date(lastClosing)
}

const subseasonAdminService = {
  /**
   * Obtiene las temporadas disponibles (años que tienen torneos en la BD).
   */
  async getSeasonsFromDb(): Promise<{ value: string; label: string }[]> {
    if (!supabase) throw new Error('Supabase no está configurado')
    const { data, error } = await supabase
      .from('tournaments')
      .select('year')
      .order('year', { ascending: false })
    if (error) throw error
    const years = [...new Set((data || []).map((r: { year: number }) => r.year))]
    return years.map(year => {
      const next = (year + 1).toString().slice(-2)
      return { value: `${year}-${next}`, label: `${year}/${year + 1}` }
    })
  },

  /**
   * Temporada en la que hay trabajo: la última con cierres mientras no esté
   * cerrada del todo; si lo está, la siguiente que ya tenga campeonatos.
   */
  async getWorkSeason(): Promise<string> {
    const [seasons, published] = await Promise.all([
      subseasonAdminService.getSeasonsFromDb(),
      publishedSeasonsService.getPublished({ fresh: true }),
    ])
    const newest = seasons[0]?.value ?? getCurrentSeasonValue()
    const latest = getLatestPublishedSeason(published)
    if (!latest || newest <= latest) return latest ?? newest
    return (await isSeasonClosed(latest, published)) ? newest : latest
  },

  /**
   * Obtiene datos para el monitor de subtemporadas: torneos por subtemporada,
   * si tienen posiciones, última actualización y si la temporada ya se cerró alguna vez.
   */
  async getMonitorData(season: string): Promise<SubseasonMonitorData> {
    if (!supabase) throw new Error('Supabase no está configurado')
    const year = getYearFromSeason(season)

    const { data: tournaments, error: tError } = await supabase
      .from('tournaments')
      .select(`
        id, name, type, surface, category, regionId, startDate, endDate,
        positions(id),
        region:regions(name)
      `)
      .eq('year', year)

    if (tError) throw tError

    const list = (tournaments || []) as Array<{
      id: string
      name: string
      type: string
      surface: string
      category: string
      regionId: string | null
      startDate: string | null
      endDate: string | null
      positions: { id: string }[] | null
      region: { name: string } | null
    }>

    const bySubseason: Record<SubseasonId, TournamentMonitorItem[]> = {
      1: [], 2: [], 3: [], 4: []
    }

    const flatTournaments: TournamentCellItem[] = []

    for (const t of list) {
      const sub = getSubseasonFromTournament(t.surface, t.category)
      const positionCount = Array.isArray(t.positions) ? t.positions.length : 0
      const hasPositions = positionCount > 0
      if (sub) {
        bySubseason[sub].push({
          id: t.id,
          name: t.name,
          type: t.type,
          hasPositions,
          surface: t.surface,
          category: t.category,
          positionCount,
          date: t.endDate ?? t.startDate
        })
      }
      flatTournaments.push({
        id: t.id,
        name: t.name,
        type: t.type,
        surface: (t.surface || '').toUpperCase(),
        category: (t.category || '').toUpperCase(),
        positionCount,
        regionId: t.regionId ?? null,
        regionName: t.region?.name ?? null
      })
    }

    const subseasons: SubseasonBlock[] = [1, 2, 3, 4].map(id => ({
      id: id as SubseasonId,
      label: SUBSEASON_NAMES[id as SubseasonId],
      tournaments: bySubseason[id as SubseasonId] || []
    }))

    const timestampInfo = await getRankingTimestampsForSeason(season)
    const { lastUpdated, lastRankingRebuild, lastPointsUpdate } = timestampInfo

    const published = await publishedSeasonsService.getPublished({ fresh: true })
    const lastClosed = getLastClosedSubseason(season, published)
    const perSubseason = (test: (id: SubseasonId) => boolean): Record<SubseasonId, boolean> => ({
      1: test(1),
      2: test(2),
      3: test(3),
      4: test(4),
    })

    return {
      season,
      subseasons,
      flatTournaments,
      lastUpdated,
      lastRankingRebuild,
      lastPointsUpdate,
      subseasonClosed: perSubseason((id) => id <= lastClosed),
      subseasonRecalculable: perSubseason(
        (id) => getPendingRecalculation(season, id, published) === 'subseason'
      ),
      closeSeasonBlockReason: getCloseSeasonBlockReason(season, published),
      seasonClosed: await isSeasonClosed(season, published),
    }
  },

  getRankingTimestampsForSeason,
}

export default subseasonAdminService
