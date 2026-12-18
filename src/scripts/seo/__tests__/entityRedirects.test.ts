import { describe, it, expect } from 'vitest'
import { buildSlugMap, buildTournamentRedirectLines } from '../entityRedirects'
import type { LoadedSeoData } from '../types'

const TEAM_UUID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
const REGION_UUID = '11111111-2222-3333-4444-555555555555'
const TOURNAMENT_UUID = '99999999-8888-7777-6666-555555555555'

const baseData = (): LoadedSeoData => ({
  teams: [
    {
      id: TEAM_UUID,
      name: 'Atis Tirma',
      slug: 'atis-tirma',
      location: null,
      updatedAt: null,
      region: null,
    },
    {
      id: 'atis-tirma',
      name: 'Slug como id',
      slug: 'atis-tirma',
      location: null,
      updatedAt: null,
      region: null,
    },
  ],
  regions: [
    {
      id: REGION_UUID,
      name: 'Canarias',
      slug: 'canarias',
      createdAt: null,
      updatedAt: null,
    },
  ],
  tournaments: [
    {
      id: TOURNAMENT_UUID,
      name: 'CE1 2025',
      slug: 'ce1-2025-playa-mixto',
      type: 'NACIONAL',
      year: 2025,
      surface: 'beach',
      category: 'mixed',
      updatedAt: null,
      region: null,
    },
  ],
  regionSlugById: new Map([[REGION_UUID, 'canarias']]),
  rankingsByTeamId: new Map(),
  positionsByTournament: new Map(),
  teamsByRegionId: new Map(),
  latestSeason: null,
  teamCount: 2,
  tournamentCount: 1,
  entityMaxLastmod: undefined,
})

describe('buildSlugMap', () => {
  it('mapea UUID conocido al slug canónico', () => {
    const map = buildSlugMap(baseData())
    expect(map.teams[TEAM_UUID]).toBe('atis-tirma')
    expect(map.regions[REGION_UUID]).toBe('canarias')
    expect(map.tournaments[TOURNAMENT_UUID]).toBe('ce1-2025-playa-mixto')
  })

  it('no incluye slugs canónicos que ya coinciden con el segmento de URL', () => {
    const map = buildSlugMap(baseData())
    expect(map.teams['atis-tirma']).toBeUndefined()
  })

  it('mapea ids numéricos al slug canónico (equipos, regiones y campeonatos)', () => {
    const data = baseData()
    data.teams.push({ id: '136', name: 'Polbo', slug: 'polbo', location: null, updatedAt: null, region: null })
    data.regions.push({ id: '2', name: 'Norte', slug: 'norte', createdAt: null, updatedAt: null })
    data.tournaments.push({
      id: '99',
      name: 'CR Nordeste',
      slug: 'campeonato-regional-nordeste-playa-mixto-2023-24',
      type: 'REGIONAL',
      year: 2023,
      surface: 'BEACH',
      category: 'MIXED',
      updatedAt: null,
      region: null,
    })
    const map = buildSlugMap(data)
    expect(map.teams['136']).toBe('polbo')
    expect(map.regions['2']).toBe('norte')
    expect(map.tournaments['99']).toBe('campeonato-regional-nordeste-playa-mixto-2023-24')
  })

  it('genera reglas de redirección para campeonatos con id numérico', () => {
    const data = baseData()
    data.tournaments.push({
      id: '99',
      name: 'CR',
      slug: 'cr-2023',
      type: 'REGIONAL',
      year: 2023,
      surface: 'BEACH',
      category: 'MIXED',
      updatedAt: null,
      region: null,
    })
    expect(buildTournamentRedirectLines(data.tournaments)).toContain('/campeonatos/99  /campeonatos/cr-2023  301')
  })
})
