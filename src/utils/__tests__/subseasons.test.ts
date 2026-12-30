import { describe, expect, it } from 'vitest'
import { ALL_RANKING_SURFACES, type Subupdate } from '@/utils/coefficientCalculator'
import {
  formatWeight,
  getCloseBlockReason,
  getCloseSeasonBlockReason,
  getLastClosedSubseason,
  getLatestPublishedSeason,
  getPendingRecalculation,
  getRankingWindow,
  getSeasonContribution,
  getSubseasonEndDate,
  getSubseasonFromTournament,
  resolveSurfaceReferenceSeason,
} from '@/utils/subseasons'

const published = (entries: Record<string, Subupdate>) => new Map(Object.entries(entries))

describe('temporadas cerradas', () => {
  it('una temporada sin cierres no es la más reciente', () => {
    expect(getLatestPublishedSeason(published({ '2024-25': 4, '2025-26': 4 }))).toBe('2025-26')
    expect(getLatestPublishedSeason(published({}))).toBeNull()
  })

  it('una temporada antigua sin rankings se da por terminada; la nueva, por abierta', () => {
    const p = published({ '2025-26': 4 })
    expect(getLastClosedSubseason('2019-20', p)).toBe(4)
    expect(getLastClosedSubseason('2026-27', p)).toBe(0)
  })

  it('una modalidad abierta remite a la última temporada en que se cerró', () => {
    const p = published({ '2025-26': 4, '2026-27': 1 })
    expect(resolveSurfaceReferenceSeason('beach_mixed', '2026-27', p)).toBe('2026-27')
    expect(resolveSurfaceReferenceSeason('grass_open', '2026-27', p)).toBe('2025-26')
    expect(resolveSurfaceReferenceSeason('grass_open', '2026-27', published({}))).toBe('2026-27')
  })
})

describe('ventana de temporadas', () => {
  it('temporada completa: cuatro temporadas con peso único', () => {
    const w = getRankingWindow(ALL_RANKING_SURFACES, '2025-26', published({ '2025-26': 4 }))
    expect(w.seasons).toEqual(['2025-26', '2024-25', '2023-24', '2022-23'])
    expect(w.weights).toEqual([1, 0.8, 0.5, 0.2])
  })

  it('temporada a medias: cinco temporadas y peso según modalidad', () => {
    const p = published({ '2025-26': 4, '2026-27': 1 })
    const w = getRankingWindow(['beach_mixed', 'grass_open'], '2026-27', p)
    expect(w.seasons).toHaveLength(5)
    expect(w.weights.map(formatWeight)).toEqual(['×0–1', '×0,8–1', '×0,5–0,8', '×0,2–0,5', '×0–0,2'])
    expect(
      getSeasonContribution(
        { season: '2025-26', beach_mixed_points: 100, grass_open_points: 300 },
        ['beach_mixed', 'grass_open'],
        w
      )
    ).toEqual({ base_points: 400, weighted_points: 380, coefficient: 0.95 })
  })
})

describe('orden de cierre', () => {
  const p = published({ '2025-26': 4, '2026-27': 1 })

  it('permite cerrar la siguiente y recalcular las ya cerradas', () => {
    expect(getCloseBlockReason(2, '2026-27', p)).toBeNull()
    expect(getCloseBlockReason(1, '2026-27', p)).toBeNull()
    expect(getCloseBlockReason(3, '2025-26', p)).toBeNull()
  })

  it('no permite saltarse una ni empezar otra temporada con la anterior abierta', () => {
    expect(getCloseBlockReason(3, '2026-27', p)).toContain('Playa open/women')
    expect(getCloseBlockReason(1, '2027-28', p)).toContain('2026-27 sigue abierta')
  })

  it('funciona sin ningún cierre previo', () => {
    expect(getCloseBlockReason(1, '2026-27', published({}))).toBeNull()
  })
})

it('las fechas de las subtemporadas avanzan sin solaparse entre temporadas', () => {
  const dates = ['2024-25', '2025-26'].flatMap((s) =>
    ([1, 2, 3, 4] as Subupdate[]).map((n) => getSubseasonEndDate(s, n))
  )
  expect(dates[0]).toBe('2024-12-31')
  expect(dates[1]).toBe('2025-03-31')
  expect([...dates].sort()).toEqual(dates)
})

describe('qué hay que recalcular tras corregir un resultado', () => {
  const p = published({ '2025-26': 4, '2026-27': 2 })

  it('nada si la subtemporada sigue abierta', () => {
    expect(getPendingRecalculation('2026-27', 3, p)).toBe('none')
    expect(getPendingRecalculation('2027-28', 1, p)).toBe('none')
  })

  it('solo la subtemporada si su temporada está en curso', () => {
    expect(getPendingRecalculation('2026-27', 1, p)).toBe('subseason')
    expect(getPendingRecalculation('2026-27', 2, p)).toBe('subseason')
  })

  it('todo si su temporada está completa', () => {
    expect(getPendingRecalculation('2025-26', 1, p)).toBe('all')
    expect(getPendingRecalculation('2025-26', 4, published({ '2025-26': 4 }))).toBe('all')
  })

  it('un campeonato indoor no pertenece a ninguna subtemporada', () => {
    expect(getSubseasonFromTournament('BEACH', 'WOMEN')).toBe(2)
    expect(getSubseasonFromTournament('GRASS', 'MIXED')).toBe(3)
    expect(getSubseasonFromTournament('INDOOR', 'OPEN')).toBeNull()
  })
})

describe('cierre de temporada', () => {
  it('exige las cuatro subtemporadas y que sea la última', () => {
    expect(getCloseSeasonBlockReason('2026-27', published({ '2025-26': 4, '2026-27': 3 }))).toContain('subtemporada 4')
    expect(getCloseSeasonBlockReason('2026-27', published({ '2025-26': 4, '2026-27': 4 }))).toBeNull()
    expect(getCloseSeasonBlockReason('2025-26', published({ '2025-26': 4, '2026-27': 1 }))).toContain('Recalcular todo')
  })
})
