import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_RANKING_SURFACES } from '@/utils/coefficientCalculator'
import { getPointsForPosition } from '@/utils/tournamentUtils'
import { createFakeSupabase } from './fakeSupabase'

const db = vi.hoisted(() => ({ client: null as any }))
vi.mock('@/services/supabaseService', () => ({
  get supabase() {
    return db.client
  },
}))

import teamSeasonRankingsService from '@/services/teamSeasonRankingsService'
import publishedSeasonsService from '@/services/publishedSeasonsService'
import rankingStateService from '@/services/rankingStateService'
import rankingUpdateService from '@/services/rankingUpdateService'
import seasonService from '@/services/seasonService'
import subseasonAdminService from '@/services/subseasonAdminService'

let tables: Record<string, any[]>
const surfaces = (value: number) => Object.fromEntries(ALL_RANKING_SURFACES.map((s) => [`${s}_points`, value]))
const beachMixed = { year: 2026, surface: 'BEACH', category: 'MIXED' }
const pending = () => tables.admin_notifications.find((n) => n.status === 'pending')?.metadata.pending

beforeEach(async () => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  const tournament = { id: 't1', year: 2026, type: 'CE1', surface: 'BEACH', category: 'MIXED' }
  const position = (teamId: string, place: number) => ({
    id: teamId,
    tournamentId: 't1',
    teamId,
    position: place,
    points: 0, // sin calcular: lo tiene que arreglar el cierre
    tournaments: tournament,
    teams: { id: teamId, regionId: 'r' },
  })
  tables = {
    tournaments: [tournament],
    positions: [position('A', 2), position('B', 1)],
    regional_coefficients: [],
    admin_notifications: [],
    team_season_points: [
      { team_id: 'A', season: '2025-26', ...surfaces(100) },
      { team_id: 'B', season: '2025-26', ...surfaces(80) },
    ],
    team_season_rankings: [],
  }
  db.client = createFakeSupabase(tables)
  publishedSeasonsService.clearCache()
  await teamSeasonRankingsService.calculateSeasonRankings('2025-26', [1, 2, 3, 4])
})

describe('cerrar una subtemporada', () => {
  it('hace todos los cálculos con un solo botón', async () => {
    expect(await rankingUpdateService.closeSubseason('2026-27', 1)).toMatchObject({ success: true })

    const first = getPointsForPosition(1, 'CE1', 0)
    expect(tables.positions.find((p) => p.teamId === 'B').points).toBe(first)
    const seasonPoints = tables.team_season_points.find((r) => r.team_id === 'B' && r.season === '2026-27')
    expect(seasonPoints.beach_mixed_points).toBe(first)
    expect(seasonPoints.subseason_1_beach_mixed_rank).toBe(1)
    const ranking = tables.team_season_rankings.find((r) => r.team_id === 'B' && r.season === '2026-27')
    expect(ranking.subupdate_1_global_rank).toBeGreaterThan(0)
    expect(ranking.subupdate_2_global_rank).toBeUndefined()
  })
})

describe('corregir una subtemporada cerrada', () => {
  const seasonRow = (team: string, season: string) =>
    tables.team_season_points.find((r) => r.team_id === team && r.season === season)

  it('quita los puntos de un equipo al que se le borran los resultados', async () => {
    await rankingUpdateService.closeSubseason('2026-27', 1)
    const ranking = () => tables.team_season_rankings.find((r) => r.team_id === 'B' && r.season === '2026-27')
    const before = ranking().subupdate_1_global_points
    const removed = seasonRow('B', '2026-27').beach_mixed_points

    for (const left of [['A'], []]) {
      tables.positions = tables.positions.filter((p) => left.includes(p.teamId))
      expect((await rankingUpdateService.closeSubseason('2026-27', 1)).success).toBe(true)
      expect(seasonRow('B', '2026-27').beach_mixed_points).toBe(0)
      expect(ranking().subupdate_1_global_points).toBeCloseTo(before - removed)
    }
    expect(seasonRow('A', '2026-27').beach_mixed_points).toBe(0)
    expect(seasonRow('B', '2025-26').beach_mixed_points).toBe(80)
  })
})

describe('aviso «Ranking desactualizado»', () => {
  it('no salta por una subtemporada abierta ni por un indoor', async () => {
    await rankingStateService.markAfterEdit([beachMixed, { ...beachMixed, surface: 'INDOOR' }])
    expect(await rankingStateService.getRankingState()).toEqual({ isDirty: false, message: null })
  })

  it('se va al recalcular justo lo que cambió, y vuelve si se corrige otra vez', async () => {
    await rankingUpdateService.closeSubseason('2026-27', 1)
    await rankingStateService.markAfterEdit([beachMixed])
    expect((await rankingStateService.getRankingState()).message).toContain('2026-27')

    await rankingUpdateService.closeSubseason('2026-27', 1)
    expect((await rankingStateService.getRankingState()).isDirty).toBe(false)

    await rankingStateService.markAfterEdit([beachMixed])
    expect(pending()).toEqual(['2026-27:1'])
    expect(tables.admin_notifications).toHaveLength(1)
  })

  it('recalcular una no borra lo pendiente de otra', async () => {
    await rankingUpdateService.closeSubseason('2026-27', 1)
    await rankingStateService.markAfterEdit([beachMixed, { ...beachMixed, year: 2025 }])
    await rankingUpdateService.closeSubseason('2026-27', 1)
    expect(pending()).toEqual(['all'])
    expect((await rankingStateService.getRankingState()).message).toContain('Recalcular todo')

    await rankingStateService.clearAll()
    expect((await rankingStateService.getRankingState()).isDirty).toBe(false)
  })
})

describe('temporada en la que hay trabajo', () => {
  it('no pasa a la siguiente hasta cerrar la anterior con sus coeficientes', async () => {
    const calculatedAt = '2026-08-01T10:00:00.000Z'
    tables.team_season_points.forEach((r) => (r.subseason_ranks_calculated_at = calculatedAt))
    expect(await subseasonAdminService.getWorkSeason()).toBe('2025-26')

    // Unos coeficientes anteriores al último cierre no valen como temporada cerrada.
    tables.regional_coefficients = [{ season: '2025-26', appliedAt: '2026-03-01T10:00:00+00:00' }]
    expect(await subseasonAdminService.getWorkSeason()).toBe('2025-26')

    tables.regional_coefficients = [{ season: '2025-26', appliedAt: '2026-08-02T10:00:00+00:00' }]
    expect(await subseasonAdminService.getWorkSeason()).toBe('2026-27')
  })
})

describe('orden de las correcciones', () => {
  it('no cierra la 2 con cambios sin recalcular en la 1', async () => {
    await rankingUpdateService.closeSubseason('2026-27', 1)
    await rankingStateService.markAfterEdit([beachMixed])
    const blocked = await rankingUpdateService.closeSubseason('2026-27', 2)
    expect(blocked.success).toBe(false)
    expect(blocked.message).toContain('Playa mixto 2026-27')

    await rankingUpdateService.closeSubseason('2026-27', 1)
    expect((await rankingUpdateService.closeSubseason('2026-27', 2)).success).toBe(true)
  })
})

describe('cerrar la temporada', () => {
  const mockCoefficients = (saved: number, failed: number) =>
    vi.spyOn(seasonService, 'calculateAndSaveRegionalCoefficients').mockResolvedValue({
      season: '2025-26',
      calculated: saved + failed,
      saved,
      failed,
      errors: failed ? ['sin permiso'] : [],
    })

  it('se niega si falta alguna subtemporada, sin escribir nada', async () => {
    const save = mockCoefficients(3, 0)
    await rankingUpdateService.closeSubseason('2026-27', 1)
    const result = await rankingUpdateService.closeSeason('2026-27')
    expect(result.success).toBe(false)
    expect(result.message).toContain('subtemporada 2')
    expect(save).not.toHaveBeenCalled()
  })

  it('con las cuatro cerradas guarda los coeficientes, y avisa si no se guardan', async () => {
    const save = mockCoefficients(3, 0)
    expect((await rankingUpdateService.closeSeason('2025-26')).success).toBe(true)
    expect(save).toHaveBeenCalledWith('2025-26')

    mockCoefficients(0, 3)
    const failed = await rankingUpdateService.closeSeason('2025-26')
    expect(failed.success).toBe(false)
    expect(failed.message).toContain('sin permiso')
  })
})
