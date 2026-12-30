import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_RANKING_SURFACES } from '@/utils/coefficientCalculator'
import { createFakeSupabase } from './fakeSupabase'

const db = vi.hoisted(() => ({ client: null as any }))
vi.mock('@/services/supabaseService', () => ({
  get supabase() {
    return db.client
  },
}))

import teamSeasonRankingsService from '@/services/teamSeasonRankingsService'
import publishedSeasonsService from '@/services/publishedSeasonsService'
import seasonPointsService from '@/services/seasonPointsService'
import seasonService from '@/services/seasonService'
import hybridRankingService from '@/services/hybridRankingService'

const SEASONS = ['2021-22', '2022-23', '2023-24', '2024-25', '2025-26', '2026-27']
let tables: Record<string, any[]>

const points = (team_id: string, season: string, value: number) => ({
  team_id,
  season,
  ...Object.fromEntries(ALL_RANKING_SURFACES.map((s) => [`${s}_points`, value])),
})
const ranking = (team: string, season: string) =>
  tables.team_season_rankings.find((r) => r.team_id === team && r.season === season)

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  // 2026-27: solo se ha jugado playa mixto, y esta vez gana B.
  const open = (team: string, value: number) => ({ ...points(team, '2026-27', 0), beach_mixed_points: value })
  tables = {
    team_season_points: [
      ...SEASONS.slice(0, 5).flatMap((s) => [points('A', s, 100), points('B', s, 80)]),
      open('A', 10),
      open('B', 1000),
    ],
    team_season_rankings: [],
  }
  db.client = createFakeSupabase(tables)
  publishedSeasonsService.clearCache()
  await teamSeasonRankingsService.calculateSeasonRankings('2025-26', [1, 2, 3, 4])
})

describe('cierre de subtemporada', () => {
  it('cerrar la 1 escribe solo la 1 y conserva las modalidades sin jugar', async () => {
    const before = structuredClone(ranking('A', '2025-26'))
    expect((await teamSeasonRankingsService.closeSubseason('2026-27', 1)).success).toBe(true)

    const a = ranking('A', '2026-27')
    // Playa mixto: 10 + 100·1,5 = 160; las otras cinco siguen en 250.
    expect(a.subupdate_1_global_points).toBe(160 + 250 * 5)
    expect(a.beach_mixed_points).toBe(160)
    expect(a.grass_open_points).toBe(250)
    expect(a.subupdate_1_global_rank).toBe(2)
    ;[2, 3, 4].forEach((n) => expect(a[`subupdate_${n}_global_rank`]).toBeUndefined())
    expect(ranking('A', '2025-26')).toEqual(before)
    expect((await publishedSeasonsService.getPublished()).get('2026-27')).toBe(1)
  })

  it('cerrar la 2 no toca lo guardado de la 1', async () => {
    await teamSeasonRankingsService.closeSubseason('2026-27', 1)
    const first = ranking('A', '2026-27').subupdate_1_global_points
    tables.team_season_points.find((r) => r.team_id === 'A' && r.season === '2026-27').beach_mixed_points = 999
    await teamSeasonRankingsService.closeSubseason('2026-27', 2)
    expect(ranking('A', '2026-27').subupdate_1_global_points).toBe(first)
    expect(ranking('A', '2026-27').subupdate_2_global_rank).toBeGreaterThan(0)
  })

  it('recalcular la 1 rehace también las posteriores ya cerradas, y ninguna abierta', async () => {
    await teamSeasonRankingsService.closeSubseason('2026-27', 1)
    await teamSeasonRankingsService.closeSubseason('2026-27', 2)
    const second = ranking('A', '2026-27').subupdate_2_global_points
    tables.team_season_points.find((r) => r.team_id === 'A' && r.season === '2026-27').beach_mixed_points = 110
    await teamSeasonRankingsService.closeSubseason('2026-27', 1)
    expect(ranking('A', '2026-27').subupdate_2_global_points).toBeCloseTo(second + 100)
    expect(ranking('A', '2026-27').subupdate_3_global_rank).toBeUndefined()
  })

  it('la actualización masiva no cierra una temporada abierta', async () => {
    const result = await teamSeasonRankingsService.recalculateAllSeasons()
    expect(result.success).toBe(true)
    expect(ranking('A', '2026-27')).toBeUndefined()
    expect(ranking('A', '2021-22').subupdate_4_global_rank).toBe(1)
  })

  it('no deja saltarse una subtemporada', async () => {
    expect(await teamSeasonRankingsService.getCloseBlockReason('2026-27', 1)).toBeNull()
    expect(await teamSeasonRankingsService.getCloseBlockReason('2026-27', 3)).toContain('subtemporada 1')
  })
})

describe('lo que ve el público', () => {
  it('una temporada empezada sin cierres no cambia el ranking', async () => {
    expect(await hybridRankingService.getMostRecentSeason()).toBe('2025-26')
    await teamSeasonRankingsService.closeSubseason('2026-27', 1)
    expect(await hybridRankingService.getMostRecentSeason()).toBe('2026-27')
    expect(await hybridRankingService.getMostRecentSeasonForCategory('beach_mixed')).toBe('2026-27')
    expect(await hybridRankingService.getMostRecentSeasonForCategory('grass_open')).toBe('2025-26')
  })
})

describe('lecturas grandes', () => {
  it('los puntos de temporada suman todas las posiciones aunque pasen de 1.000', async () => {
    tables.regional_coefficients = []
    tables.positions = Array.from({ length: 2500 }, (_, i) => ({
      id: String(i).padStart(5, '0'),
      position: 1,
      points: 1,
      teamId: 'A',
      tournaments: { year: i < 1300 ? 2026 : 2025, type: 'CE1', surface: 'BEACH', category: 'MIXED' },
      teams: { id: 'A', regionId: 'r' },
    }))
    const result = await seasonPointsService.calculateAndSaveSeasonPoints('2026-27')
    expect(result.success).toBe(true)
    const row = tables.team_season_points.find((r) => r.team_id === 'A' && r.season === '2026-27')
    expect(row.beach_mixed_points).toBe(1300)
  })
})

describe('coeficientes regionales', () => {
  it('recalcular conserva los ajustes manuales', async () => {
    const computed = (modality: string) => ({
      id: `r-${modality}`,
      regionId: 'r',
      season: '2025-26',
      modality,
      coefficient: 1.1,
      calculatedValue: 1.1,
      isManualOverride: false,
      appliedAt: '',
    })
    vi.spyOn(seasonService, 'calculateRegionalCoefficients').mockResolvedValue([
      computed('beach_mixed'),
      computed('beach_open'),
    ] as any)
    tables.regional_coefficients = [{ ...computed('beach_mixed'), coefficient: 0.9, isManualOverride: true }]

    const result = await seasonService.calculateAndSaveRegionalCoefficients('2025-26')

    expect(result.saved).toBe(2)
    const saved = Object.fromEntries(tables.regional_coefficients.map((c) => [c.modality, c]))
    expect(saved.beach_mixed).toMatchObject({ coefficient: 0.9, isManualOverride: true, calculatedValue: 1.1 })
    expect(saved.beach_open).toMatchObject({ coefficient: 1.1, isManualOverride: false })
  })
})
