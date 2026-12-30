/**
 * Servicio para gestionar la tabla team_season_points
 * Cache materializada de puntos por equipo y temporada
 */

import { supabase } from './supabaseService'
import seasonService from './seasonService'
import { fetchAllRows } from '@/utils/fetchAllRows'
import { getPointsForPosition, getOffsetForTournament, getYearFromSeason } from '@/utils/tournamentUtils'

export interface SeasonPoints {
  id: string
  team_id: string
  season: string
  beach_mixed_points: number
  beach_open_points: number
  beach_women_points: number
  grass_mixed_points: number
  grass_open_points: number
  grass_women_points: number
  last_updated: string
  tournaments_played?: {
    beach_mixed?: number
    beach_open?: number
    beach_women?: number
    grass_mixed?: number
    grass_open?: number
    grass_women?: number
  }
  // Rankings por subtemporada
  subseason_1_beach_mixed_rank?: number        // Ranking en subtemporada 1: playa mixto
  subseason_2_beach_open_women_rank?: number  // (legacy) Ranking combinado subtemporada 2
  subseason_2_beach_open_rank?: number        // Ranking en subtemporada 2: playa open
  subseason_2_beach_women_rank?: number       // Ranking en subtemporada 2: playa women
  subseason_3_grass_mixed_rank?: number       // Ranking en subtemporada 3: césped mixto
  subseason_4_grass_open_women_rank?: number  // (legacy) Ranking combinado subtemporada 4
  subseason_4_grass_open_rank?: number       // Ranking en subtemporada 4: césped open
  subseason_4_grass_women_rank?: number       // Ranking en subtemporada 4: césped women
  final_season_global_rank?: number           // Ranking global final de la temporada
  subseason_ranks_calculated_at?: string       // Timestamp de cuando se calcularon los rankings
}

export interface SurfacePointsMap {
  beach_mixed: number
  beach_open: number
  beach_women: number
  grass_mixed: number
  grass_open: number
  grass_women: number
}

const seasonPointsService = {
  /**
   * Calcular y guardar los puntos de una temporada, de todos los equipos o de uno.
   *
   * `resetMissing` pone a cero a los equipos que tenían puntos guardados y ya no
   * tienen resultados. Solo para la temporada en curso: en las antiguas podría
   * haber puntos guardados sin sus resultados.
   */
  calculateAndSaveSeasonPoints: async (
    season: string,
    teamId?: string,
    { resetMissing = false }: { resetMissing?: boolean } = {}
  ): Promise<{ success: boolean; message: string; updated: number }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      console.log(`📊 Calculando puntos para temporada ${season}${teamId ? ` y equipo ${teamId}` : ''}...`)

      // Obtener el año de la temporada (ej: "2024-25" -> 2024)
      const seasonYear = parseInt(season.split('-')[0])

      // Cargar coeficientes regionales de la temporada anterior. Convención:
      // el coeficiente calculado con season=T se aplica a los regionales de T+1.
      const prevSeason = `${seasonYear - 1}-${String(seasonYear).slice(-2)}`
      const regionalCoeffs = await seasonService.getRegionalCoefficients(prevSeason)
      const regionalCoeffMap = new Map<string, number>()
      regionalCoeffs.forEach(c => {
        regionalCoeffMap.set(`${c.regionId}-${c.modality}`, c.coefficient)
      })
      console.log(`📊 Coeficientes regionales (base ${prevSeason}): ${regionalCoeffMap.size} entradas`)

      // `!inner` es necesario para que el filtro por año descarte posiciones de
      // otras temporadas; sin él solo vacía el torneo embebido y llegan todas.
      const positions = await fetchAllRows<any>((from, to) => {
        const query = supabase
          .from('positions')
          .select(`
          id,
          position,
          points,
          teamId,
          tournamentId,
          tournaments:tournamentId!inner(
            id,
            name,
            year,
            type,
            surface,
            category
          ),
          teams:teamId(
            id,
            name,
            regionId
          )
        `)
          .eq('tournaments.year', seasonYear)
          .order('id', { ascending: true })
          .range(from, to)

        return teamId ? query.eq('teamId', teamId) : query
      })

      const savedTeams =
        resetMissing && !teamId
          ? await fetchAllRows<{ team_id: string }>((from, to) =>
              supabase
                .from('team_season_points')
                .select('team_id')
                .eq('season', season)
                .order('team_id', { ascending: true })
                .range(from, to)
            )
          : []

      if (positions.length === 0 && savedTeams.length === 0) {
        console.log('⚠️ No hay posiciones para esta temporada')
        return { success: true, message: 'No hay posiciones para procesar', updated: 0 }
      }

      // Agrupar puntos por equipo y superficie
      const teamPointsMap: { [teamId: string]: Partial<SurfacePointsMap> & { tournaments_played: Partial<SurfacePointsMap>, best_position: Partial<SurfacePointsMap> } } = {}

      positions.forEach(position => {
        const tournament = position.tournaments
        const team = position.teams

        if (!tournament || !team || !tournament.surface || !tournament.category) {
          return
        }

        const surface = `${tournament.surface.toLowerCase()}_${tournament.category.toLowerCase()}` as keyof SurfacePointsMap
        const tid = team.id

        if (!teamPointsMap[tid]) {
          teamPointsMap[tid] = {
            tournaments_played: {},
            best_position: {}
          }
        }

        // Coeficiente regional: solo afecta a torneos REGIONAL. Los campeonatos
        // de España (CE1/CE2) suman sus puntos base sin modificar.
        const isRegional = tournament.type === 'REGIONAL'
        const regionalCoef = isRegional
          ? (regionalCoeffMap.get(`${team.regionId}-${surface}`) ?? 1.0)
          : 1.0

        // Sumar puntos
        if (!teamPointsMap[tid][surface]) {
          teamPointsMap[tid][surface] = 0
        }
        teamPointsMap[tid][surface]! += (position.points || 0) * regionalCoef

        // Contar torneos
        if (!teamPointsMap[tid].tournaments_played[surface]) {
          teamPointsMap[tid].tournaments_played[surface] = 0
        }
        teamPointsMap[tid].tournaments_played[surface]! += 1

        // Mejor posición
        const currentBest = teamPointsMap[tid].best_position[surface]
        if (!currentBest || position.position < currentBest) {
          teamPointsMap[tid].best_position[surface] = position.position
        }
      })

      savedTeams.forEach(({ team_id }) => {
        teamPointsMap[team_id] ??= { tournaments_played: {}, best_position: {} }
      })

      // Preparar datos para upsert (sin best_position: columna eliminada en migración 006)
      const upsertData = Object.keys(teamPointsMap).map(tid => {
        const tournamentsPlayed = teamPointsMap[tid].tournaments_played || {}
        const totalPlayed = Object.values(tournamentsPlayed).reduce((sum, count) => sum + (count || 0), 0)
        return {
          team_id: tid,
          season: season,
          beach_mixed_points: teamPointsMap[tid].beach_mixed || 0,
          beach_open_points: teamPointsMap[tid].beach_open || 0,
          beach_women_points: teamPointsMap[tid].beach_women || 0,
          grass_mixed_points: teamPointsMap[tid].grass_mixed || 0,
          grass_open_points: teamPointsMap[tid].grass_open || 0,
          grass_women_points: teamPointsMap[tid].grass_women || 0,
          tournaments_played: totalPlayed,
          last_updated: new Date().toISOString()
        }
      })

      console.log(`💾 Guardando ${upsertData.length} registros válidos (de ${Object.keys(teamPointsMap).length} equipos totales)...`)

      // Upsert en la base de datos
      const { data: upsertedData, error: upsertError } = await supabase
        .from('team_season_points')
        .upsert(upsertData, {
          onConflict: 'team_id,season',
          ignoreDuplicates: false
        })
        .select()

      if (upsertError) {
        console.error('❌ Error en upsert:', upsertError)
        throw upsertError
      }

      console.log(`✅ ${upsertedData?.length || 0} registros actualizados`)

      return {
        success: true,
        message: `Temporada ${season} calculada exitosamente`,
        updated: upsertedData?.length || 0
      }

    } catch (error: any) {
      console.error('❌ Error calculando puntos de temporada:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        updated: 0
      }
    }
  },

  /**
   * Recalcular `positions.points` con la curva vigente, en una temporada o en
   * todas. Los puntos por temporada solo suman lo ya guardado aquí, así que este
   * paso va siempre antes.
   */
  recomputePositionPoints: async (
    season?: string
  ): Promise<{ success: boolean; message: string; updated: number }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      console.log(`🧮 Recalculando puntos de las posiciones de ${season ?? 'todas las temporadas'}...`)

      // Traer todos los torneos con el dato necesario para el offset CE2
      const tournamentsQuery = supabase
        .from('tournaments')
        .select('id, type, divisionSize, parentTournamentId')
      const { data: tournaments, error: tournamentsError } = await (season
        ? tournamentsQuery.eq('year', getYearFromSeason(season))
        : tournamentsQuery)

      if (tournamentsError) {
        throw tournamentsError
      }

      const allPositions = await fetchAllRows<{ tournamentId: string }>((from, to) =>
        supabase
          .from('positions')
          .select('id, tournamentId')
          .order('id', { ascending: true })
          .range(from, to)
      )

      const ce1PositionCounts = new Map<string, number>()
      for (const pos of allPositions) {
        const tid = pos.tournamentId
        ce1PositionCounts.set(tid, (ce1PositionCounts.get(tid) ?? 0) + 1)
      }

      let updated = 0

      for (const tournament of tournaments || []) {
        const ce1PositionCount =
          tournament.type === 'CE2' && tournament.parentTournamentId
            ? ce1PositionCounts.get(tournament.parentTournamentId)
            : undefined
        const offset = getOffsetForTournament(
          tournament.type,
          tournament.divisionSize,
          ce1PositionCount
        )

        const { data: positions, error: positionsError } = await supabase
          .from('positions')
          .select('id, position, teamId, tournamentId')
          .eq('tournamentId', tournament.id)

        if (positionsError) {
          console.error(`❌ Error obteniendo posiciones del torneo ${tournament.id}:`, positionsError)
          throw positionsError
        }

        if (!positions || positions.length === 0) continue

        const recomputed = positions.map(p => ({
          id: p.id,
          tournamentId: p.tournamentId,
          teamId: p.teamId,
          position: p.position,
          points: getPointsForPosition(p.position, tournament.type, offset)
        }))

        const { error: upsertError } = await supabase
          .from('positions')
          .upsert(recomputed, { onConflict: 'id' })

        if (upsertError) {
          console.error(`❌ Error actualizando posiciones del torneo ${tournament.id}:`, upsertError)
          throw upsertError
        }

        updated += recomputed.length
      }

      // Sincronizar divisionSize de CE2 con el conteo real del CE1 padre
      for (const tournament of tournaments || []) {
        if (tournament.type !== 'CE2' || !tournament.parentTournamentId) continue
        const ce1Count = ce1PositionCounts.get(tournament.parentTournamentId)
        if (ce1Count != null && ce1Count >= 1 && tournament.divisionSize !== ce1Count) {
          await supabase
            .from('tournaments')
            .update({ divisionSize: ce1Count })
            .eq('id', tournament.id)
        }
      }

      console.log(`✅ ${updated} posiciones recalculadas`)

      return {
        success: true,
        message: `${updated} posiciones recalculadas con la curva vigente`,
        updated
      }
    } catch (error: any) {
      console.error('❌ Error recalculando puntos de posiciones:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        updated: 0
      }
    }
  },

  /**
   * Regenerar todas las temporadas desde datos brutos
   */
  regenerateAllSeasons: async (): Promise<{ success: boolean; message: string; seasons: string[] }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      console.log('🔄 Regenerando todas las temporadas desde datos brutos...')

      // Obtener todas las temporadas únicas de los torneos
      const { data: tournaments, error: tournamentsError } = await supabase
        .from('tournaments')
        .select('year')
        .not('year', 'is', null)
        .order('year', { ascending: false })

      if (tournamentsError) {
        throw tournamentsError
      }

      const uniqueYears = [...new Set(tournaments?.map(t => t.year) || [])]
      const seasons = uniqueYears.map(year => {
        const nextYear = (year + 1).toString().slice(-2)
        return `${year}-${nextYear}`
      })

      console.log(`📅 Temporadas encontradas: ${seasons.join(', ')}`)

      // Calcular cada temporada
      const failures: string[] = []
      for (const season of seasons) {
        console.log(`\n⏳ Procesando temporada ${season}...`)
        const result = await seasonPointsService.calculateAndSaveSeasonPoints(season)
        if (!result.success) failures.push(`${season}: ${result.message}`)
      }

      if (failures.length > 0) {
        throw new Error(`No se pudieron regenerar todas las temporadas (${failures.join('; ')})`)
      }

      console.log('\n✅ Regeneración completa exitosa')

      return {
        success: true,
        message: `${seasons.length} temporadas regeneradas exitosamente`,
        seasons
      }

    } catch (error: any) {
      console.error('❌ Error regenerando temporadas:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        seasons: []
      }
    }
  },

  /**
   * Guarda en `team_season_points` el puesto de cada equipo en las modalidades de
   * la subtemporada. Es uno de los pasos del cierre de subtemporada.
   */
  calculateSubseasonRankings: async (
    season: string,
    subseason: 1 | 2 | 3 | 4
  ): Promise<{ success: boolean; message: string; updated: number }> => {
    try {
      if (!supabase) {
        throw new Error('Supabase no está configurado')
      }

      console.log(`📊 Calculando rankings para subtemporada ${subseason} de ${season}...`)

      // Subtemporadas 1 y 3: una sola modalidad. Subtemporadas 2 y 4: open y women por separado.
      const seasonYear = parseInt(season.split('-')[0])
      const seasonsList = [
        season,
        `${seasonYear - 1}-${seasonYear.toString().slice(-2)}`,
        `${seasonYear - 2}-${(seasonYear - 1).toString().slice(-2)}`,
        `${seasonYear - 3}-${(seasonYear - 2).toString().slice(-2)}`
      ]

      console.log(`📅 Temporadas a considerar: ${seasonsList.join(', ')}`)

      const surfaces = subseason === 1 ? ['beach_mixed'] : subseason === 2 ? ['beach_open', 'beach_women'] : subseason === 3 ? ['grass_mixed'] : ['grass_open', 'grass_women']

      const { data: seasonData, error } = await supabase
        .from('team_season_points')
        .select(`
          team_id,
          season,
          ${surfaces.map(surf => `${surf}_points`).join(', ')}
        `)
        .in('season', seasonsList)

      if (error) {
        console.error('❌ Error obteniendo datos de temporada:', error)
        throw error
      }

      console.log(`📦 Registros obtenidos: ${seasonData?.length || 0}`)

      let updates: any[]

      if (subseason === 1 || subseason === 3) {
        // Una sola modalidad: un ranking, una columna
        const column = subseason === 1 ? 'subseason_1_beach_mixed_rank' : 'subseason_3_grass_mixed_rank'
        const surface = surfaces[0]
        const teamPointsMap: { [teamId: string]: number } = {}
        seasonData?.forEach((row: any) => {
          const teamId = row.team_id
          const seasonRow = row.season
          const basePoints = row[`${surface}_points`] || 0
          if (basePoints <= 0) return
          const seasonIndex = seasonsList.indexOf(seasonRow)
          const coefficient = [1.0, 0.8, 0.5, 0.2][seasonIndex] ?? 0
          if (!teamPointsMap[teamId]) teamPointsMap[teamId] = 0
          teamPointsMap[teamId] += basePoints * coefficient
        })
        const sorted = Object.entries(teamPointsMap)
          .map(([team_id, total_points]) => ({ team_id, total_points, rank: 0 }))
          .sort((a, b) => b.total_points - a.total_points)
        sorted.forEach((t, i) => { t.rank = i + 1 })
        console.log(`✅ ${sorted.length} equipos rankeados en ${surface}`)
        updates = sorted.map(r => ({
          team_id: r.team_id,
          season,
          [column]: r.rank,
          subseason_ranks_calculated_at: new Date().toISOString()
        }))
      } else {
        // Subtemporada 2 o 4: open y women por separado (dos rankings, dos columnas)
        const colOpen = subseason === 2 ? 'subseason_2_beach_open_rank' : 'subseason_4_grass_open_rank'
        const colWomen = subseason === 2 ? 'subseason_2_beach_women_rank' : 'subseason_4_grass_women_rank'
        const [surfaceOpen, surfaceWomen] = surfaces

        const rankBySurface = (surf: keyof SurfacePointsMap) => {
          const teamPointsMap: { [teamId: string]: number } = {}
          seasonData?.forEach((row: any) => {
            const teamId = row.team_id
            const seasonRow = row.season
            const basePoints = row[`${surf}_points`] || 0
            if (basePoints <= 0) return
            const seasonIndex = seasonsList.indexOf(seasonRow)
            const coefficient = [1.0, 0.8, 0.5, 0.2][seasonIndex] ?? 0
            if (!teamPointsMap[teamId]) teamPointsMap[teamId] = 0
            teamPointsMap[teamId] += basePoints * coefficient
          })
          const sorted = Object.entries(teamPointsMap)
            .map(([team_id, total_points]) => ({ team_id, total_points, rank: 0 }))
            .sort((a, b) => b.total_points - a.total_points)
          sorted.forEach((t, i) => { t.rank = i + 1 })
          return Object.fromEntries(sorted.map(t => [t.team_id, t.rank]))
        }

        const rankOpen = rankBySurface(surfaceOpen as keyof SurfacePointsMap)
        const rankWomen = rankBySurface(surfaceWomen as keyof SurfacePointsMap)
        console.log(`✅ ${Object.keys(rankOpen).length} equipos en ${surfaceOpen}, ${Object.keys(rankWomen).length} en ${surfaceWomen}`)

        const allTeamIds = new Set([...Object.keys(rankOpen), ...Object.keys(rankWomen)])
        updates = Array.from(allTeamIds).map(team_id => ({
          team_id,
          season,
          [colOpen]: rankOpen[team_id] ?? null,
          [colWomen]: rankWomen[team_id] ?? null,
          subseason_ranks_calculated_at: new Date().toISOString()
        }))
      }

      console.log(`💾 Actualizando ${updates.length} registros...`)

      // Hacer upsert de los rankings
      const { data: updatedData, error: updateError } = await supabase
        .from('team_season_points')
        .upsert(updates, {
          onConflict: 'team_id,season',
          ignoreDuplicates: false
        })
        .select()

      if (updateError) {
        console.error('❌ Error actualizando rankings:', updateError)
        throw updateError
      }

      console.log(`✅ Rankings de subtemporada ${subseason} calculados exitosamente`)

      return {
        success: true,
        message: `Subtemporada ${subseason} de ${season} calculada exitosamente`,
        updated: updatedData?.length || 0
      }

    } catch (error: any) {
      console.error('❌ Error calculando rankings de subtemporada:', error)
      return {
        success: false,
        message: error.message || 'Error desconocido',
        updated: 0
      }
    }
  },
}

export default seasonPointsService

