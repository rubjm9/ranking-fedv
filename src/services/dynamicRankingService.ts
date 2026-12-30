/**
 * Servicio simplificado para cálculo dinámico de rankings globales
 * Actualizado para usar el nuevo sistema team_season_rankings
 */

import { supabase } from './supabaseService'
import teamSeasonRankingsService from './teamSeasonRankingsService'

export interface DynamicRankingEntry {
  team_id: string
  team_name: string
  region_name: string
  total_points: number
  rank: number
  breakdown: {
    beach_mixed_points: number
    beach_open_points: number
    beach_women_points: number
    grass_mixed_points: number
    grass_open_points: number
    grass_women_points: number
  }
}

const dynamicRankingService = {
  /**
   * Obtener historial de ranking global para gráficas
   * Usa rankings pre-calculados de team_season_rankings (MUCHO MÁS RÁPIDO)
   */
  getGlobalRankingHistory: async (teamId?: string): Promise<any[]> => {
    try {
      if (!supabase || !teamId) {
        throw new Error('Supabase o teamId no configurado')
      }

      console.log(`🔄 Obteniendo ranking global histórico para equipo ${teamId}...`)

      // OPTIMIZADO: Obtener solo los datos del equipo específico, ordenados por temporada
      const { data: teamRankings, error } = await supabase
        .from('team_season_rankings')
        .select('season, beach_mixed_points, beach_open_points, beach_women_points, grass_mixed_points, grass_open_points, grass_women_points, subupdate_1_global_rank, subupdate_1_global_points, subupdate_2_global_rank, subupdate_2_global_points, subupdate_3_global_rank, subupdate_3_global_points, subupdate_4_global_rank, subupdate_4_global_points')
        .eq('team_id', teamId)
        .order('season', { ascending: true })

      if (error) {
        console.error('Error obteniendo rankings del equipo:', error)
        return []
      }

      if (!teamRankings || teamRankings.length === 0) {
        console.log('⚠️ No hay datos en team_season_rankings para este equipo.')
        return []
      }

      console.log(`📊 Registros encontrados: ${teamRankings.length} temporadas`)

      // Para cada temporada, calcular posición global sumando todas las superficies
      const historyData: any[] = []

      for (const row of teamRankings) {
        // Obtener datos de las 4 subtemporadas para esta temporada
        historyData.push({
          date: `${parseInt(row.season.split('-')[0])}-12-31`,
          season: row.season,
          category: 'global',
          subupdate1: {
            rank: row.subupdate_1_global_rank,
            points: row.subupdate_1_global_points
          },
          subupdate2: {
            rank: row.subupdate_2_global_rank,
            points: row.subupdate_2_global_points
          },
          subupdate3: {
            rank: row.subupdate_3_global_rank,
            points: row.subupdate_3_global_points
          },
          subupdate4: {
            rank: row.subupdate_4_global_rank,
            points: row.subupdate_4_global_points
          }
        })
      }

      console.log(`✅ Historial obtenido: ${historyData.length} puntos de datos`)
      return historyData

    } catch (error) {
      console.error('❌ Error obteniendo historial de ranking global:', error)
      return []
    }
  },
}

export default dynamicRankingService
