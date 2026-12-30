import { describe, expect, it } from 'vitest'
import {
  ALL_RANKING_SURFACES,
  computeSurfaceRanking,
  computeWeightedPointsForSubupdate,
  getCoefficientsForSubupdate,
  getSeasonsNeededForSubupdate,
  type Subupdate,
  type TeamSeasonPointsRow,
} from '@/utils/coefficientCalculator'

const SUBUPDATES: Subupdate[] = [1, 2, 3, 4]

// Puntos reales de cuatro equipos, en el orden de ALL_RANKING_SURFACES.
const POINTS: Record<string, Record<string, number[]>> = {
  barbaros: {
    '2025-26': [586.05, 293.8, 722, 0, 189, 0],
    '2024-25': [155.6, 218.4, 321, 234, 260, 0],
    '2023-24': [323.25, 124, 234, 0, 0, 0],
    '2022-23': [314.6, 0, 0, 73, 0, 0],
    '2021-22': [225, 101, 170, 0, 0, 0],
  },
  corocotta: {
    '2025-26': [421, 374, 234, 0, 260, 0],
    '2024-25': [421, 406, 0, 0, 138, 0],
    '2023-24': [699, 444, 522, 0, 153, 0],
    '2022-23': [622, 289, 444, 0, 444, 0],
    '2021-22': [449, 234, 722, 444, 444, 850],
  },
  bravas: {
    '2025-26': [526.8, 101.6, 0, 0, 0, 0],
    '2024-25': [696.8, 101.2, 614, 0, 0, 0],
    '2023-24': [604.8, 210, 614, 0, 124, 0],
    '2022-23': [447.15, 321, 722, 0, 0, 0],
    '2021-22': [686, 321, 522, 260, 0, 0],
  },
  quijotes: {
    '2025-26': [939.25, 965, 614, 850, 1000, 850],
    '2024-25': [170.2, 1093.5, 522, 850, 1000, 722],
    '2023-24': [165.05, 722, 444, 850, 1000, 722],
    '2022-23': [176.05, 522, 289, 0, 1000, 614],
    '2021-22': [250, 614, 189, 522, 722, 614],
  },
}

const ROWS = Object.entries(POINTS).flatMap(([team_id, seasons]) =>
  Object.entries(seasons).map(
    ([season, points]) =>
      ({
        team_id,
        season,
        ...Object.fromEntries(ALL_RANKING_SURFACES.map((s, i) => [`${s}_points`, points[i]])),
      }) as unknown as TeamSeasonPointsRow
  )
)

describe('pesos por subtemporada', () => {
  it.each(SUBUPDATES)('subtemporada %i: cada modalidad suma cuatro temporadas y un 250 %%', (n) => {
    const coefficients = getCoefficientsForSubupdate(n, '2025-26')
    ALL_RANKING_SURFACES.forEach((surface) => {
      const weights = Object.values(coefficients[surface])
      expect(weights).toHaveLength(4)
      expect(weights.reduce((a, b) => a + b, 0)).toBeCloseTo(2.5)
    })
  })

  it.each(SUBUPDATES)('subtemporada %i: se piden todas las temporadas que pesan', (n) => {
    const needed = getSeasonsNeededForSubupdate(n, '2025-26')
    Object.values(getCoefficientsForSubupdate(n, '2025-26')).forEach((weights) =>
      Object.keys(weights).forEach((season) => expect(needed).toContain(season))
    )
  })

  it('cada modalidad avanza solo al cerrarse su subtemporada', () => {
    const latest = (n: Subupdate) =>
      ALL_RANKING_SURFACES.filter((s) => getCoefficientsForSubupdate(n, '2025-26')[s]['2025-26'] === 1)
    expect(latest(1)).toEqual(['beach_mixed'])
    expect(latest(2)).toEqual(['beach_mixed', 'beach_open', 'beach_women'])
    expect(latest(3)).toEqual(['beach_mixed', 'beach_open', 'beach_women', 'grass_mixed'])
    expect(latest(4)).toEqual([...ALL_RANKING_SURFACES])
  })
})

describe('puntos globales con datos reales de 2025-26', () => {
  // Las subtemporadas 1, 2 y 4 son las cifras publicadas; la 3 es la corregida.
  it.each([
    ['barbaros', [2345.57, 3091.9, 3023.2, 3160.2]],
    ['corocotta', [3798.2, 3624.1, 3535.3, 3329.8]],
    ['bravas', [3691.77, 2921.63, 2869.63, 2832.43]],
    ['quijotes', [10115.74, 10617.94, 10938.55, 11176.15]],
  ] as const)('%s', (team, expected) => {
    SUBUPDATES.forEach((n, i) =>
      expect(computeWeightedPointsForSubupdate(ROWS, team, n, '2025-26')).toBeCloseTo(expected[i], 1)
    )
  })

  it('con los mismos resultados cada año, la puntuación no cambia entre subtemporadas', () => {
    const rows = ['2021-22', '2022-23', '2023-24', '2024-25', '2025-26'].map(
      (season) =>
        ({
          team_id: 'x',
          season,
          ...Object.fromEntries(ALL_RANKING_SURFACES.map((s) => [`${s}_points`, 100])),
        }) as unknown as TeamSeasonPointsRow
    )
    expect(SUBUPDATES.map((n) => computeWeightedPointsForSubupdate(rows, 'x', n, '2025-26'))).toEqual([
      1500, 1500, 1500, 1500,
    ])
  })
})

it('el ranking de una modalidad ordena, numera y excluye a quien no tiene puntos', () => {
  const ranking = computeSurfaceRanking(ROWS, 'grass_mixed', '2025-26')
  expect(ranking.map((t) => [t.team_id, t.rank])).toEqual([
    ['quijotes', 1],
    ['barbaros', 2],
  ])
  expect(ranking[0].points).toBe(1955)
})
