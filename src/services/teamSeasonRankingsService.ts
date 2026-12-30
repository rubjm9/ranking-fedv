/**
 * Servicio para gestionar la tabla team_season_rankings
 * Rankings históricos por superficie con coeficientes de antigüedad aplicados
 */

import { supabase } from './supabaseService'
import {
  getTeamDisplayNameForCategory,
  TEAM_RANKING_NAME_SELECT,
} from '@/utils/teamNames'
import publishedSeasonsService from './publishedSeasonsService'
import { fetchAllRows } from '@/utils/fetchAllRows'
import {
  getCloseBlockReason,
  getLastClosedSubseason,
} from '@/utils/subseasons'
import {
  ALL_RANKING_SURFACES,
  computeAllTeamsGlobalPointsForSubupdate,
  computeSurfaceRanking,
  getAllSeasonsNeededForSubupdates,
  SUBSEASON_BY_SURFACE,
  type Subupdate,
  type TeamSeasonPointsRow,
} from '@/utils/coefficientCalculator'

export interface TeamSeasonRanking {
  id: string
  team_id: string
  season: string
  beach_mixed_rank?: number
  beach_mixed_points: number
  beach_mixed_position_change?: number
  beach_mixed_points_change?: number
  beach_open_rank?: number
  beach_open_points: number
  beach_open_position_change?: number
  beach_open_points_change?: number
  beach_women_rank?: number
  beach_women_points: number
  beach_women_position_change?: number
  beach_women_points_change?: number
  grass_mixed_rank?: number
  grass_mixed_points: number
  grass_mixed_position_change?: number
  grass_mixed_points_change?: number
  grass_open_rank?: number
  grass_open_points: number
  grass_open_position_change?: number
  grass_open_points_change?: number
  grass_women_rank?: number
  grass_women_points: number
  grass_women_position_change?: number
  grass_women_points_change?: number
  subupdate_1_global_rank?: number
  subupdate_1_global_points?: number
  subupdate_1_global_position_change?: number
  subupdate_1_global_points_change?: number
  subupdate_2_global_rank?: number
  subupdate_2_global_points?: number
  subupdate_2_global_position_change?: number
  subupdate_2_global_points_change?: number
  subupdate_3_global_rank?: number
  subupdate_3_global_points?: number
  subupdate_3_global_position_change?: number
  subupdate_3_global_points_change?: number
  subupdate_4_global_rank?: number
  subupdate_4_global_points?: number
  subupdate_4_global_position_change?: number
  subupdate_4_global_points_change?: number
  calculated_at: string
  created_at: string
  updated_at: string
}

export interface RankingEntry {
  team_id: string
  team_name: string
  region_name: string
  location?: string | null
  rank: number
  points: number
  breakdown?: {
    current_season: number
    previous_season: number
    two_seasons_ago: number
    three_seasons_ago: number
  }
}

export type Surface = 'beach_mixed' | 'beach_open' | 'beach_women' | 'grass_mixed' | 'grass_open' | 'grass_women'

// Helper: Obtener temporada anterior
const getPreviousSeason = (season: string): string => {
  const year = parseInt(season.split('-')[0])
  return `${year - 1}-${(year).toString().slice(-2)}`
}

// Declaradas `string` porque supabase-js no sabe tipar columnas interpoladas.
const POINTS_SELECT: string = ['team_id', 'season', ...ALL_RANKING_SURFACES.map((s) => `${s}_points`)].join(', ')

const buildSubupdateGlobalFields = (
  season: string,
  seasonPointsRows: TeamSeasonPointsRow[],
  previousRows: Array<Record<string, unknown>>,
  subupdates: Subupdate[]
): Map<string, Record<string, number | null>> => {
  const previousByTeam = new Map(
    previousRows.map((row) => [row.team_id as string, row])
  )
  const result = new Map<string, Record<string, number | null>>()

  subupdates.forEach((subupdate) => {
    const pointsMap = computeAllTeamsGlobalPointsForSubupdate(
      seasonPointsRows,
      subupdate,
      season
    )

    const ranked = [...pointsMap.entries()]
      .map(([team_id, points]) => ({ team_id, points, rank: 0 }))
      .sort((a, b) => b.points - a.points)

    ranked.forEach((team, index) => {
      team.rank = index + 1
    })

    ranked.forEach((team) => {
      if (!result.has(team.team_id)) {
        result.set(team.team_id, {})
      }
      const fields = result.get(team.team_id)!
      const rankCol = `subupdate_${subupdate}_global_rank`
      const pointsCol = `subupdate_${subupdate}_global_points`
      const posChangeCol = `subupdate_${subupdate}_global_position_change`
      const ptsChangeCol = `subupdate_${subupdate}_global_points_change`

      const prev = previousByTeam.get(team.team_id)
      const prevRank = (prev?.[rankCol] as number) || 0
      const prevPoints = (prev?.[pointsCol] as number) || 0

      fields[rankCol] = team.rank
      fields[pointsCol] = team.points

      if (prevRank > 0) {
        fields[posChangeCol] = prevRank - team.rank
        fields[ptsChangeCol] = parseFloat((team.points - prevPoints).toFixed(2))
      } else {
        fields[posChangeCol] = 0
        fields[ptsChangeCol] = 0
      }
    })
  })

  return result
}

const ALL_SUBUPDATES: Subupdate[] = [1, 2, 3, 4]

const PREVIOUS_RANKING_SELECT: string = [
  'team_id',
  ...ALL_RANKING_SURFACES.flatMap((s) => [`${s}_rank`, `${s}_points`]),
  ...ALL_SUBUPDATES.flatMap((n) => [`subupdate_${n}_global_rank`, `subupdate_${n}_global_points`]),
].join(', ')

const teamSeasonRankingsService = {
  /**
   * Calcula y guarda los rankings de una temporada.
   *
   * `subupdates` son las subtemporadas cuyo ranking global se escribe; el resto
   * no se toca. Las modalidades que siguen abiertas conservan al 100 % el
   * resultado de la temporada anterior, también en su ranking propio.
   */
  calculateSeasonRankings: async (
    season: string,
    subupdates: Subupdate[]
  ): Promise<{ success: boolean; message: string; updated: number }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }
      if (subupdates.length === 0) {
        return { success: true, message: `${season} no tiene subtemporadas cerradas`, updated: 0 }
      }

      console.log(`🚀 Calculando rankings de ${season} (subtemporadas ${subupdates.join(', ')})...`)

      const published = await publishedSeasonsService.getPublished({ fresh: true })
      const lastClosed = Math.max(getLastClosedSubseason(season, published), ...subupdates)
      const previousSeason = getPreviousSeason(season)

      const seasonPoints = await fetchAllRows<any>((from, to) =>
        supabase
          .from('team_season_points')
          .select(POINTS_SELECT)
          .in('season', getAllSeasonsNeededForSubupdates(season))
          .order('season', { ascending: false })
          .order('team_id', { ascending: true })
          .range(from, to)
      )

      const previousRows = await fetchAllRows<any>((from, to) =>
        supabase
          .from('team_season_rankings')
          .select(PREVIOUS_RANKING_SELECT)
          .eq('season', previousSeason)
          .order('team_id', { ascending: true })
          .range(from, to)
      )
      const previousByTeam = new Map(previousRows.map((row) => [row.team_id as string, row]))

      const globalFieldsByTeam = buildSubupdateGlobalFields(season, seasonPoints, previousRows, subupdates)

      const surfaceRankings = ALL_RANKING_SURFACES.map((surface) => {
        const referenceSeason = SUBSEASON_BY_SURFACE[surface] <= lastClosed ? season : previousSeason
        const ranking = computeSurfaceRanking(seasonPoints, surface, referenceSeason)
        return { surface, byTeam: new Map(ranking.map((team) => [team.team_id, team])) }
      })

      const teamIds = new Set<string>(globalFieldsByTeam.keys())
      surfaceRankings.forEach(({ byTeam }) => byTeam.forEach((_team, teamId) => teamIds.add(teamId)))

      if (teamIds.size === 0) {
        return { success: true, message: `No hay puntos para calcular ${season}`, updated: 0 }
      }

      const calculatedAt = new Date().toISOString()
      const upsertData = [...teamIds].map((teamId) => {
        const row: Record<string, unknown> = {
          team_id: teamId,
          season,
          calculated_at: calculatedAt,
          ...globalFieldsByTeam.get(teamId),
        }

        surfaceRankings.forEach(({ surface, byTeam }) => {
          const current = byTeam.get(teamId)
          const previous = previousByTeam.get(teamId)
          const previousRank = (previous?.[`${surface}_rank`] as number) || 0
          const previousPoints = (previous?.[`${surface}_points`] as number) || 0
          const comparable = !!current && previousRank > 0

          row[`${surface}_rank`] = current?.rank ?? null
          row[`${surface}_points`] = current?.points ?? 0
          // Positivo = subió (antes estaba en un puesto peor)
          row[`${surface}_position_change`] = comparable ? previousRank - current.rank : 0
          row[`${surface}_points_change`] = comparable
            ? parseFloat((current.points - previousPoints).toFixed(2))
            : 0
        })

        return row
      })

      const { data, error } = await supabase
        .from('team_season_rankings')
        .upsert(upsertData, {
          onConflict: 'team_id,season',
          ignoreDuplicates: false
        })
        .select()

      if (error) {
        console.error('❌ Error guardando rankings:', error)
        throw error
      }

      console.log(`✅ Rankings guardados: ${data?.length || 0} equipos`)

      return {
        success: true,
        message: `Rankings calculados para temporada ${season}`,
        updated: data?.length || 0
      }

    } catch (error: any) {
      console.error('❌ Error calculando rankings de temporada:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        updated: 0
      }
    } finally {
      publishedSeasonsService.clearCache()
    }
  },

  /**
   * Cierra una subtemporada, o la recalcula si ya lo estaba. Las anteriores no
   * se tocan; las posteriores ya cerradas se rehacen porque dependen de ella.
   */
  closeSubseason: async (season: string, subseason: Subupdate) => {
    const published = await publishedSeasonsService.getPublished({ fresh: true })
    const last = Math.max(subseason, getLastClosedSubseason(season, published))
    return teamSeasonRankingsService.calculateSeasonRankings(
      season,
      ALL_SUBUPDATES.filter((n) => n >= subseason && n <= last)
    )
  },

  /** Motivo por el que no se puede cerrar una subtemporada, o `null` si se puede. */
  getCloseBlockReason: async (season: string, subupdate: Subupdate): Promise<string | null> =>
    getCloseBlockReason(subupdate, season, await publishedSeasonsService.getPublished({ fresh: true })),

  /**
   * Obtiene el ranking completo de una superficie para una temporada
   */
  getSeasonRankingBySurface: async (
    season: string,
    surface: Surface
  ): Promise<RankingEntry[]> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await supabase
        .from('team_season_rankings')
        .select(`
          team_id,
          ${surface}_rank,
          ${surface}_points,
          teams(${TEAM_RANKING_NAME_SELECT}, location, region:regions(name))
        `)
        .eq('season', season)
        .not(`${surface}_rank`, 'is', null)
        .order(`${surface}_rank`, { ascending: true })

      if (error) {
        console.error('Error obteniendo ranking:', error)
        throw error
      }

      return (data || []).map((row: any) => ({
        team_id: row.team_id,
        team_name: getTeamDisplayNameForCategory(row.teams, surface),
        region_name: row.teams?.region?.name || 'Sin región',
        location: row.teams?.location?.trim() || null,
        rank: row[`${surface}_rank`],
        points: row[`${surface}_points`]
      }))

    } catch (error) {
      console.error('Error obteniendo ranking por superficie:', error)
      return []
    }
  },

  /**
   * Obtiene el historial de rankings de un equipo en una superficie
   */
  getTeamRankingHistory: async (
    teamId: string,
    surface: Surface
  ): Promise<Array<{ season: string; rank: number; points: number }>> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await supabase
        .from('team_season_rankings')
        .select(`
          season,
          ${surface}_rank,
          ${surface}_points
        `)
        .eq('team_id', teamId)
        .not(`${surface}_rank`, 'is', null)
        .order('season', { ascending: false })

      if (error) {
        console.error('Error obteniendo historial:', error)
        throw error
      }

      return (data || []).map((row: any) => ({
        season: row.season,
        rank: row[`${surface}_rank`],
        points: row[`${surface}_points`]
      }))

    } catch (error) {
      console.error('Error obteniendo historial de equipo:', error)
      return []
    }
  },

  /**
   * Obtiene el historial de ranking global de un equipo (usando subupdate_4)
   */
  getTeamGlobalRankingHistory: async (
    teamId: string
  ): Promise<Array<{ season: string; rank: number; points: number }>> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await supabase
        .from('team_season_rankings')
        .select(`
          season,
          subupdate_4_global_rank,
          subupdate_4_global_points
        `)
        .eq('team_id', teamId)
        .not('subupdate_4_global_rank', 'is', null)
        .order('season', { ascending: false })

      if (error) {
        console.error('Error obteniendo historial global:', error)
        throw error
      }

      return (data || []).map((row: any) => ({
        season: row.season,
        rank: row.subupdate_4_global_rank,
        points: row.subupdate_4_global_points || 0
      }))

    } catch (error) {
      console.error('Error obteniendo historial global de equipo:', error)
      return []
    }
  },

  /**
   * Recalcula rankings para todas las temporadas disponibles
   */
  recalculateAllSeasons: async (): Promise<{ success: boolean; message: string; totalUpdated: number }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      console.log('🔄 Recalculando rankings para todas las temporadas...')

      // Todas las temporadas con puntos, de más antigua a más reciente
      const seasonRows = await fetchAllRows<{ season: string }>((from, to) =>
        supabase
          .from('team_season_points')
          .select('season, team_id')
          .order('season', { ascending: true })
          .order('team_id', { ascending: true })
          .range(from, to)
      )
      const uniqueSeasons = [...new Set(seasonRows.map((row) => row.season))]
      const published = await publishedSeasonsService.getPublished({ fresh: true })

      let totalUpdated = 0
      const recalculated: string[] = []
      const failures: string[] = []

      for (const season of uniqueSeasons) {
        // Solo se reescribe lo ya cerrado: recalcular nunca cierra una subtemporada
        const lastClosed = getLastClosedSubseason(season, published)
        const subupdates = ALL_SUBUPDATES.filter((n) => n <= lastClosed)
        if (subupdates.length === 0) {
          console.log(`⏭️ ${season}: sin subtemporadas cerradas, no se publica nada`)
          continue
        }

        const result = await teamSeasonRankingsService.calculateSeasonRankings(season, subupdates)
        if (result.success) {
          totalUpdated += result.updated
          recalculated.push(season)
        } else {
          failures.push(`${season}: ${result.message}`)
        }
      }

      if (failures.length > 0) {
        return {
          success: false,
          message: `No se pudieron recalcular todas las temporadas (${failures.join('; ')})`,
          totalUpdated
        }
      }

      return {
        success: true,
        message: `Rankings recalculados para ${recalculated.length} temporadas`,
        totalUpdated
      }

    } catch (error: any) {
      console.error('❌ Error recalculando todas las temporadas:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        totalUpdated: 0
      }
    }
  },

  /**
   * Obtiene todos los rankings de un equipo para una temporada
   */
  getTeamSeasonRankings: async (teamId: string, season: string): Promise<TeamSeasonRanking | null> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      // maybeSingle(): que un equipo no tenga fila en esa temporada es normal;
      // con single() PostgREST devuelve 406 y ensucia la consola.
      const { data, error } = await supabase
        .from('team_season_rankings')
        .select('*')
        .eq('team_id', teamId)
        .eq('season', season)
        .maybeSingle()

      if (error) {
        throw error
      }

      return data
    } catch (error) {
      console.error('Error obteniendo rankings de equipo:', error)
      return null
    }
  },

  /**
   * Obtiene el ranking de una superficie con cambios de posición pre-calculados
   * Optimizado: No requiere cálculos adicionales en el frontend
   */
  getRankingWithPositionChanges: async (
    season: string,
    surface: Surface
  ): Promise<Array<{
    team_id: string
    team_name: string
    region_name: string
    location?: string | null
    logo?: string
    rank: number
    points: number
    position_change: number
    points_change: number
  }>> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await supabase
        .from('team_season_rankings')
        .select(`
          team_id,
          ${surface}_rank,
          ${surface}_points,
          ${surface}_position_change,
          ${surface}_points_change,
          teams(${TEAM_RANKING_NAME_SELECT}, location, logo, region:regions(name))
        `)
        .eq('season', season)
        .not(`${surface}_rank`, 'is', null)
        .order(`${surface}_rank`, { ascending: true })

      if (error) {
        console.error('Error obteniendo ranking con cambios:', error)
        throw error
      }

      return (data || []).map((row: any) => ({
        team_id: row.team_id,
        team_name: getTeamDisplayNameForCategory(row.teams, surface),
        region_name: row.teams?.region?.name || 'Sin región',
        location: row.teams?.location?.trim() || null,
        logo: row.teams?.logo || null,
        rank: row[`${surface}_rank`],
        points: row[`${surface}_points`],
        position_change: row[`${surface}_position_change`] || 0,
        points_change: row[`${surface}_points_change`] || 0
      }))

    } catch (error) {
      console.error('Error obteniendo ranking con cambios de posición:', error)
      return []
    }
  },

  /**
   * Obtiene el ranking global con cambios de posición pre-calculados
   * Usa la subtemporada más reciente disponible
   */
  getGlobalRankingWithPositionChanges: async (
    season: string,
    subupdate?: 1 | 2 | 3 | 4
  ): Promise<Array<{
    team_id: string
    team_name: string
    region_name: string
    location?: string | null
    logo?: string
    rank: number
    points: number
    position_change: number
    points_change: number
  }>> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      // Determinar qué subupdate usar
      let subupdateToUse = subupdate || 4

      // Si no se especifica, encontrar la más reciente disponible
      if (!subupdate) {
        for (let i = 4; i >= 1; i--) {
          const { data: checkData } = await supabase
            .from('team_season_rankings')
            .select('team_id')
            .eq('season', season)
            .not(`subupdate_${i}_global_rank`, 'is', null)
            .limit(1)

          if (checkData && checkData.length > 0) {
            subupdateToUse = i as 1 | 2 | 3 | 4
            break
          }
        }
      }

      const rankCol = `subupdate_${subupdateToUse}_global_rank`
      const pointsCol = `subupdate_${subupdateToUse}_global_points`
      const posChangeCol = `subupdate_${subupdateToUse}_global_position_change`
      const ptsChangeCol = `subupdate_${subupdateToUse}_global_points_change`

      const { data, error } = await supabase
        .from('team_season_rankings')
        .select(`
          team_id,
          ${rankCol},
          ${pointsCol},
          ${posChangeCol},
          ${ptsChangeCol},
          teams(${TEAM_RANKING_NAME_SELECT}, location, logo, region:regions(name))
        `)
        .eq('season', season)
        .not(rankCol, 'is', null)
        .order(rankCol, { ascending: true })

      if (error) {
        console.error('Error obteniendo ranking global con cambios:', error)
        throw error
      }

      return (data || []).map((row: any) => ({
        team_id: row.team_id,
        team_name: getTeamDisplayNameForCategory(row.teams),
        region_name: row.teams?.region?.name || 'Sin región',
        location: row.teams?.location?.trim() || null,
        logo: row.teams?.logo || null,
        rank: row[rankCol],
        points: row[pointsCol],
        position_change: row[posChangeCol] || 0,
        points_change: row[ptsChangeCol] || 0
      }))

    } catch (error) {
      console.error('Error obteniendo ranking global con cambios de posición:', error)
      return []
    }
  }
}

export default teamSeasonRankingsService

