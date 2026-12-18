import { describe, it, expect } from 'vitest'
import {
  buildRegionStaticBody,
  buildResultsByTeamId,
  buildTeamStaticBody,
  buildTournamentStaticBody,
} from '../staticBodies'
import { buildSiteNav } from '../html'
import type { PositionRow, TeamRow, TournamentRow } from '../types'

const SITE = 'https://ranking.fedv.es'

const tournament = (id: string, slug: string, year: number): TournamentRow => ({
  id,
  name: slug,
  slug,
  type: 'CE1',
  year,
  surface: 'BEACH',
  category: 'MIXED',
  updatedAt: null,
  region: null,
})

const team: TeamRow = { id: '1', name: 'Polbo', slug: 'polbo', location: 'A Coruña', updatedAt: null, region: null }

const t1 = tournament('10', 'ce1-2024', 2024)
const t2 = tournament('11', 'ce1-2025', 2025)

const positions = new Map<string, PositionRow[]>([
  ['10', [{ tournamentId: '10', position: 3, points: 100, teams: { name: 'Polbo', slug: 'polbo', id: '1' } }]],
  [
    '11',
    [
      { tournamentId: '11', position: 1, points: 300, teams: { name: 'Otro', slug: 'otro', id: '2' } },
      { tournamentId: '11', position: 7, points: 80, teams: { name: 'Polbo', slug: 'polbo', id: '1' } },
    ],
  ],
])

describe('buildResultsByTeamId', () => {
  it('agrupa resultados por equipo del más reciente al más antiguo', () => {
    const byTeam = buildResultsByTeamId([t1, t2], positions)
    expect(byTeam.get('1')?.map((r) => r.tournament.year)).toEqual([2025, 2024])
    expect(byTeam.get('2')).toHaveLength(1)
  })
})

describe('cuerpos estáticos enriquecidos', () => {
  it('la ficha de equipo incluye migas, resumen, resultados y enlaces a campeonatos y región', () => {
    const results = buildResultsByTeamId([t1, t2], positions).get('1')
    const html = buildTeamStaticBody(team, 'Norte', undefined, SITE, {
      results,
      regionPath: '/regiones/norte',
      regionTeams: [{ id: '2', name: 'Otro', slug: 'otro', regionId: '5' }, { id: '1', name: 'Polbo', slug: 'polbo', regionId: '5' }],
    })
    expect(html).toContain('Migas de pan')
    expect(html).toContain('ha disputado 2 campeonatos')
    expect(html).toContain(`${SITE}/campeonatos/ce1-2025`)
    expect(html).toContain(`${SITE}/regiones/norte`)
    expect(html).toContain(`${SITE}/equipos/otro`)
    expect(html).not.toContain('equipos/polbo">Polbo</a></li>')
  })

  it('el campeonato muestra la clasificación completa, el ranking y otros campeonatos del año', () => {
    const rows: PositionRow[] = Array.from({ length: 30 }, (_, i) => ({
      tournamentId: '11',
      position: i + 1,
      points: 10,
      teams: { name: `Equipo ${i + 1}`, slug: `equipo-${i + 1}`, id: String(100 + i) },
    }))
    const html = buildTournamentStaticBody(
      t2,
      { type: t2.type, year: t2.year, surface: t2.surface, category: t2.category, region: null },
      rows,
      SITE,
      { sameYear: [t2, tournament('12', 'ce2-2025', 2025)] }
    )
    expect(html.match(/<tr><td>\d+<\/td>/g)).toHaveLength(30)
    expect(html).toContain(`${SITE}/ranking/beach-mixed`)
    expect(html).toContain(`${SITE}/campeonatos/ce2-2025`)
    expect(html).not.toContain('Otros campeonatos de 2025</h2><ul><li><a href="https://ranking.fedv.es/campeonatos/ce1-2025"')
  })

  it('la región lista sus campeonatos', () => {
    const html = buildRegionStaticBody(
      { id: '5', name: 'Norte', slug: 'norte', createdAt: null, updatedAt: null },
      '/regiones/norte',
      [],
      SITE,
      { tournaments: [t1, t2] }
    )
    expect(html).toContain('Campeonatos de Norte')
    expect(html).toContain(`${SITE}/campeonatos/ce1-2024`)
  })

  it('la navegación principal enlaza las secciones', () => {
    const nav = buildSiteNav(SITE)
    for (const path of ['/ranking/general', '/equipos', '/regiones', '/campeonatos']) {
      expect(nav).toContain(`${SITE}${path}`)
    }
  })
})
