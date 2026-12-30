import { supabase } from './supabaseService'
import { generateSlug, generateUniqueSlug } from '@/utils/slug'
import {
  type RegionSlugSource,
  getTeamPublicUrl,
  getRegionPublicUrl,
  getTournamentPublicUrl,
  buildRegionPublicSlugById,
} from '@/utils/publicUrls'
import { buildTournamentPageTitle } from '@/utils/seoTitles'
import { isMissingColumnError } from '@/utils/supabaseErrors'

export type { RegionSlugSource }
export { getTeamPublicUrl, getRegionPublicUrl, getTournamentPublicUrl, buildRegionPublicSlugById }

// Servicio principal: todas las operaciones van contra Supabase.
// Si el cliente no está disponible, las llamadas fallan en lugar de devolver datos simulados.

// Tipos de datos
export interface Team {
  id: string
  name: string
  slug?: string
  regionId: string
  location?: string
  email?: string
  logo?: string
  isFilial: boolean
  parentTeamId?: string
  hasDifferentNames: boolean
  nameOpen?: string
  nameWomen?: string
  nameMixed?: string
  createdAt: string
  updatedAt: string
  region?: Region
}

export interface Region {
  id: string
  name: string
  slug?: string
  coefficient: number
  description?: string
  floor: number
  ceiling: number
  increment: number
  createdAt: string
  updatedAt: string
  teams?: Team[]
  tournaments?: Tournament[]
}

export interface Tournament {
  id: string
  name: string
  slug?: string | null
  type: string
  year: number
  surface: string
  category: string
  regionId?: string
  region?: Region
  startDate?: string
  endDate?: string
  description?: string
  season?: string
  split?: string
  is_finished?: boolean
  regional_coefficient?: number
  createdAt: string
  updatedAt: string
}

/*
 * Resolución de slugs de región.
 *
 * `regions.slug` solo existe si se ha aplicado la migración 018. Nombrar la
 * columna en el select devolvía 400 (42703, "column regions.slug does not
 * exist") en cada resolución, así que una ficha /regiones/:slug encadenaba tres
 * 400 idénticos en la consola antes de caer al slug derivado del nombre.
 * Se pide `*`: la tabla tiene cinco filas y nueve columnas cortas, nunca falla
 * por columna ausente y aprovecha `slug` en cuanto la migración esté aplicada.
 *
 * `regionsInFlight` comparte la petición en curso, porque el efecto de
 * RegionDetailPage resuelve la región varias veces por carga. Se limpia al
 * resolverse: los datos pueden cambiar desde el panel de administración.
 */
let regionsInFlight: Promise<RegionSlugSource[]> | null = null

async function fetchRegionsForSlugResolution(): Promise<RegionSlugSource[]> {
  if (!regionsInFlight) {
    regionsInFlight = requestRegionsForSlugResolution().finally(() => {
      regionsInFlight = null
    })
  }
  return regionsInFlight
}

async function requestRegionsForSlugResolution(): Promise<RegionSlugSource[]> {
  const { data, error } = await supabase
    .from('regions')
    .select('*')
    .order('createdAt', { ascending: true })

  if (error) throw error

  return (data || []).map((region) => ({
    id: region.id,
    name: region.name,
    createdAt: region.createdAt,
    slug: region.slug ?? null,
  }))
}

function buildRegionSlugLookup(
  regions: RegionSlugSource[]
): Map<string, { id: string; slug: string | null; publicSlug: string }> {
  const usedSlugs = new Set<string>()
  const lookup = new Map<string, { id: string; slug: string | null; publicSlug: string }>()

  for (const region of regions) {
    const publicSlug = region.slug || assignSlugInBatch(region.name, usedSlugs)
    const entry = { id: region.id, slug: region.slug ?? null, publicSlug }
    lookup.set(publicSlug, entry)
    lookup.set(region.id, entry)
  }

  return lookup
}

async function resolveUniqueRegionSlug(name: string, excludeRegionId?: string): Promise<string> {
  const regions = await fetchRegionsForSlugResolution()
  const usedSlugs = new Set(
    regions
      .filter((r) => r.id !== excludeRegionId && r.slug)
      .map((r) => r.slug as string)
  )

  return generateUniqueSlug(name, usedSlugs)
}

async function resolveUniqueTeamSlug(name: string, excludeTeamId?: string): Promise<string> {
  const { data: existingTeams } = await supabase
    .from('teams')
    .select('id, slug')
    .not('slug', 'is', null)

  const existingSlugs = new Set(
    (existingTeams || [])
      .filter((t) => t.id !== excludeTeamId && t.slug)
      .map((t) => t.slug as string)
  )

  return generateUniqueSlug(name, existingSlugs)
}

async function resolveUniqueTournamentSlug(title: string, excludeTournamentId?: string): Promise<string> {
  const { data: existingTournaments } = await supabase
    .from('tournaments')
    .select('id, slug')
    .not('slug', 'is', null)

  const existingSlugs = new Set(
    (existingTournaments || [])
      .filter((t) => t.id !== excludeTournamentId && t.slug)
      .map((t) => t.slug as string)
  )

  return generateUniqueSlug(title, existingSlugs)
}

function assignSlugInBatch(name: string, usedSlugs: Set<string>, previousSlug?: string | null): string {
  if (previousSlug) usedSlugs.delete(previousSlug)
  const slug = generateUniqueSlug(name, usedSlugs)
  usedSlugs.add(slug)
  return slug
}

// Servicios de regiones usando Supabase
export const regionsService = {
  // Obtener todas las regiones
  getAll: async (params?: { search?: string }) => {
    try {
      // Primero obtener las regiones
      let query = supabase
        .from('regions')
        .select('*')
        .order('name')

      if (params?.search) {
        query = query.ilike('name', `%${params.search}%`)
      }

      const { data: regions, error } = await query
      
      if (error) {
        console.warn('Supabase error:', error.message)
        return { success: false, data: [], message: 'Error de conexión' }
      }
      
      if (!regions || regions.length === 0) {
        return { success: true, data: [], message: 'No hay regiones' }
      }

      // Obtener conteos reales para cada región
      const regionsWithCounts = await Promise.all(
        regions.map(async (region) => {
          // Contar equipos
          const { count: teamCount } = await supabase
            .from('teams')
            .select('*', { count: 'exact', head: true })
            .eq('regionId', region.id)

          // Contar torneos
          const { count: tournamentCount } = await supabase
            .from('tournaments')
            .select('*', { count: 'exact', head: true })
            .eq('regionId', region.id)

          return {
        ...region,
        _count: {
              teams: teamCount || 0,
              tournaments: tournamentCount || 0
        }
          }
        })
      )
      
      return { success: true, data: regionsWithCounts, message: 'Regiones obtenidas exitosamente' }
    } catch (error) {
      console.warn('Error de conexión:', error)
      return { success: false, data: [], message: 'Error de conexión' }
    }
  },

  // Obtener una región por ID
  getById: async (id: string) => {
    const { data, error } = await supabase
      .from('regions')
      .select(`
        *,
        teams(
          id,
          name,
          slug,
          email,
          logo,
          isFilial,
          positions(count)
        ),
        tournaments(
          id,
          name,
          slug,
          type,
          year,
          surface,
          category
        )
      `)
      .eq('id', id)
      .single()
    
    if (error) throw error
    
    // Transformar los datos para mantener compatibilidad
    const transformedData = {
      ...data,
      _count: {
        teams: data.teams?.length || 0,
        tournaments: data.tournaments?.length || 0
      }
    }
    
    return { success: true, data: transformedData, message: 'Región obtenida exitosamente' }
  },

  resolveRegion: async (slugOrId: string): Promise<{ id: string; slug: string | null; publicSlug: string }> => {
    const regions = await fetchRegionsForSlugResolution()
    const lookup = buildRegionSlugLookup(regions)
    const match = lookup.get(slugOrId)
    if (match) return match
    throw new Error(`Región "${slugOrId}" no encontrada`)
  },

  resolveId: async (slugOrId: string) => {
    const region = await regionsService.resolveRegion(slugOrId)
    return region.id
  },

  getBySlug: async (slug: string) => {
    const regionRef = await regionsService.resolveRegion(slug)
    return regionsService.getById(regionRef.id)
  },

  // Crear una nueva región
  create: async (regionData: Omit<Region, 'id' | 'createdAt' | 'updatedAt'> & { description?: string }) => {
    const slug = regionData.slug || await resolveUniqueRegionSlug(regionData.name)
    let { data, error } = await supabase
      .from('regions')
      .insert({ ...regionData, slug })
      .select()
      .single()

    if (error && isMissingColumnError(error, 'slug')) {
      const retry = await supabase
        .from('regions')
        .insert(regionData)
        .select()
        .single()
      data = retry.data
      error = retry.error
    }

    if (error) throw error
    return { success: true, data, message: 'Región creada exitosamente' }
  },

  // Actualizar una región
  update: async (id: string, regionData: Partial<Region> & { description?: string }) => {
    const payload = { ...regionData }
    if (regionData.name && !regionData.slug) {
      payload.slug = await resolveUniqueRegionSlug(regionData.name, id)
    }
    let { data, error } = await supabase
      .from('regions')
      .update(payload)
      .eq('id', id)
      .select()
      .single()

    if (error && isMissingColumnError(error, 'slug')) {
      const { slug: _slug, ...payloadWithoutSlug } = payload
      ;({ data, error } = await supabase
        .from('regions')
        .update(payloadWithoutSlug)
        .eq('id', id)
        .select()
        .single())
    }

    if (error) throw error
    return { success: true, data, message: 'Región actualizada exitosamente' }
  },

  // Eliminar una región
  delete: async (id: string) => {
    const { error } = await supabase
      .from('regions')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return { success: true, message: 'Región eliminada exitosamente' }
  }
}

// Servicios de equipos usando Supabase
export const teamsService = {
  // Obtener todos los equipos
  getAll: async (params?: { search?: string; region?: string }) => {
    try {
      let query = supabase
        .from('teams')
        .select(`
          *,
          region:regions(id, name, coefficient)
        `)
        .order('name')

      if (params?.search) {
        query = query.ilike('name', `%${params.search}%`)
      }

      if (params?.region) {
        query = query.eq('regionId', params.region)
      }

      const { data, error } = await query
      
      if (error) {
        console.warn('Supabase error en teams.getAll:', error.message)
        console.warn('Error details:', error)
        return { success: false, data: [], message: 'Error de conexión' }
      }
      
      console.log('Teams data from Supabase:', data)
      console.log('First team region data:', data?.[0]?.region)
      return { success: true, data: data || [], message: 'Equipos obtenidos exitosamente' }
    } catch (error) {
      console.warn('Error de conexión:', error)
      return { success: false, data: [], message: 'Error de conexión' }
    }
  },

  // Resolver equipo por slug o por id (para URLs canónicas)
  resolveTeam: async (slugOrId: string): Promise<{ id: string; slug: string | null }> => {
    const { data: bySlug } = await supabase
      .from('teams')
      .select('id, slug')
      .eq('slug', slugOrId)
      .maybeSingle()

    if (bySlug?.id) return { id: bySlug.id, slug: bySlug.slug ?? null }

    const { data: byId } = await supabase
      .from('teams')
      .select('id, slug')
      .eq('id', slugOrId)
      .maybeSingle()

    if (byId?.id) return { id: byId.id, slug: byId.slug ?? null }

    throw new Error(`Equipo "${slugOrId}" no encontrado`)
  },

  resolveId: async (slugOrId: string) => {
    const team = await teamsService.resolveTeam(slugOrId)
    return team.id
  },

  // Obtener un equipo por slug
  getBySlug: async (slug: string) => {
    const { data, error } = await supabase
      .from('teams')
      .select(`
        *,
        region:regions(name, coefficient),
        positions(
          *,
          tournaments(name, year, type)
        )
      `)
      .eq('slug', slug)
      .single()

    if (error) throw error
    return { success: true, data, message: 'Equipo obtenido exitosamente' }
  },

  // Obtener un equipo por ID
  getById: async (id: string) => {
    const { data, error } = await supabase
      .from('teams')
      .select(`
        *,
        region:regions(name, coefficient),
        positions(
          *,
          tournaments(name, year, type)
        )
      `)
      .eq('id', id)
      .single()
    
    if (error) throw error
    return { success: true, data, message: 'Equipo obtenido exitosamente' }
  },

  // Obtener datos detallados de un equipo para la página de vista
  getTeamDetails: async (id: string) => {
    const { data, error } = await supabase
      .from('teams')
      .select(`
        *,
        region:regions(name, coefficient),
        parentTeam:teams!parentTeamId(name),
        positions(
          *,
          tournaments(
            name,
            year,
            type,
            startDate,
            endDate
          )
        )
      `)
      .eq('id', id)
      .single()
    
    if (error) throw error
    return { success: true, data, message: 'Datos del equipo obtenidos exitosamente' }
  },

  // Crear un nuevo equipo
  create: async (teamData: Omit<Team, 'id' | 'createdAt' | 'updatedAt' | 'slug'> & { slug?: string }) => {
    const slug = teamData.slug || await resolveUniqueTeamSlug(teamData.name)
    const { data, error } = await supabase
      .from('teams')
      .insert({ ...teamData, slug })
      .select()
      .single()
    
    if (error) throw error
    return { success: true, data, message: 'Equipo creado exitosamente' }
  },

  // Actualizar un equipo
  update: async (id: string, teamData: Partial<Team>) => {
    const payload = { ...teamData }
    if (teamData.name) {
      payload.slug = await resolveUniqueTeamSlug(teamData.name, id)
    }

    const { data, error } = await supabase
      .from('teams')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return { success: true, data, message: 'Equipo actualizado exitosamente' }
  },

  // Eliminar un equipo
  delete: async (id: string) => {
    const { error } = await supabase
      .from('teams')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return { success: true, message: 'Equipo eliminado exitosamente' }
  }
}

export class DuplicateTournamentError extends Error {
  code = 'DUPLICATE_TOURNAMENT' as const

  constructor(public existing: Pick<Tournament, 'id' | 'name' | 'type' | 'year' | 'surface' | 'category' | 'regionId'>) {
    super('DUPLICATE_TOURNAMENT')
    this.name = 'DuplicateTournamentError'
  }
}

const findTournamentByCombination = async (data: {
  type: string
  year: number
  surface: string
  category: string
  regionId?: string | null
}) => {
  let query = supabase
    .from('tournaments')
    .select('id, name, year, type, surface, category, regionId')
    .eq('type', data.type)
    .eq('year', data.year)
    .eq('surface', data.surface)
    .eq('category', data.category)

  query = data.regionId
    ? query.eq('regionId', data.regionId)
    : query.is('regionId', null)

  const { data: existing, error } = await query.maybeSingle()
  if (error) throw error
  return existing
}

// Servicios de torneos usando Supabase
export const tournamentsService = {
  // Obtener todos los torneos
  getAll: async (params?: { search?: string; type?: string; year?: number }) => {
    try {
      let query = supabase
        .from('tournaments')
        .select(`
          *,
          region:regions(name)
        `)
        .order('year', { ascending: false })

      if (params?.search) {
        query = query.ilike('name', `%${params.search}%`)
      }

      if (params?.type) {
        query = query.eq('type', params.type)
      }

      if (params?.year) {
        query = query.eq('year', params.year)
      }

      const { data, error } = await query
      
      if (error) {
        console.error('❌ Supabase error:', error.message)
        throw error
      }
      
      return { success: true, data: data || [], message: 'Campeonatos obtenidos exitosamente' }
    } catch (error) {
      console.error('❌ Error de conexión:', error)
      throw error
    }
  },

  // Obtener todos los torneos con conteo de posiciones (para histórico admin)
  getForHistorico: async () => {
    if (!supabase) {
      throw new Error('Supabase client not initialized')
    }
    const { data: tournaments, error } = await supabase
      .from('tournaments')
      .select('id, year, surface, category, type, positions(id)')
      .order('year', { ascending: false })
    if (error) throw error
    const withCount = (tournaments || []).map((t: any) => ({
      id: t.id,
      year: t.year,
      surface: t.surface,
      modality: t.category ?? t.modality,
      type: t.type,
      teamCount: Array.isArray(t.positions) ? t.positions.length : 0
    }))
    return { success: true, data: withCount, message: 'OK' }
  },

  // Obtener un torneo por slug o ID (UUID legacy)
  getBySlugOrId: async (param: string) => {
    if (!supabase) {
      throw new Error('Supabase client not initialized')
    }

    const selectQuery = `
        *,
        region:regions(id, name, coefficient),
        positions(
          *,
          teams(id, name, nameOpen, nameWomen, nameMixed, logo, regionId, region:regions(id, name))
        )
      `

    const { data: bySlug, error: slugError } = await supabase
      .from('tournaments')
      .select(selectQuery)
      .eq('slug', param)
      .maybeSingle()

    const slugColumnMissing =
      isMissingColumnError(slugError, 'slug')

    if (slugError && !slugColumnMissing) throw slugError
    if (bySlug) {
      return { success: true, data: bySlug, message: 'Campeonato obtenido exitosamente' }
    }

    const { data, error } = await supabase
      .from('tournaments')
      .select(selectQuery)
      .eq('id', param)
      .single()

    if (error) throw error

    return { success: true, data, message: 'Campeonato obtenido exitosamente' }
  },

  // Obtener un torneo por ID
  getById: async (id: string) => {
    if (!supabase) {
      throw new Error('Supabase client not initialized')
    }
    
    const { data, error } = await supabase
      .from('tournaments')
      .select(`
        *,
        region:regions(id, name, coefficient),
        positions(
          *,
          teams(id, name, nameOpen, nameWomen, nameMixed, logo, regionId, region:regions(id, name))
        )
      `)
      .eq('id', id)
      .single()

    if (error) {
      throw error
    }

    return { success: true, data, message: 'Campeonato obtenido exitosamente' }
  },

  // Buscar torneo existente con la misma combinación
  findByCombination: findTournamentByCombination,

  // Obtener los CE1 de una modalidad (año/superficie/categoría) para asociar un CE2
  getCE1ByModality: async (year: number, surface: string, category: string) => {
    if (!supabase) {
      throw new Error('Supabase client not initialized')
    }
    const { data, error } = await supabase
      .from('tournaments')
      .select('id, name, year, surface, category, divisionSize, positions(count)')
      .eq('type', 'CE1')
      .eq('year', year)
      .eq('surface', surface)
      .eq('category', category)
      .order('name', { ascending: true })

    if (error) throw error
    const mapped = (data || []).map((tournament) => {
      const positionCount = Array.isArray(tournament.positions)
        ? tournament.positions[0]?.count ?? 0
        : 0
      const { positions: _positions, ...rest } = tournament
      return { ...rest, positionCount }
    })
    return { success: true, data: mapped, message: 'CE1 obtenidos exitosamente' }
  },

  // Crear un nuevo torneo
  create: async (tournamentData: Omit<Tournament, 'id' | 'createdAt' | 'updatedAt'>) => {
    const existing = await findTournamentByCombination({
      type: tournamentData.type,
      year: tournamentData.year,
      surface: tournamentData.surface,
      category: tournamentData.category,
      regionId: tournamentData.regionId ?? null,
    })

    if (existing) {
      throw new DuplicateTournamentError(existing)
    }

    let region: { name: string } | null = tournamentData.region?.name
      ? { name: tournamentData.region.name }
      : null
    if (!region && tournamentData.regionId) {
      const { data: regionRow } = await supabase
        .from('regions')
        .select('name')
        .eq('id', tournamentData.regionId)
        .maybeSingle()
      if (regionRow?.name) region = { name: regionRow.name }
    }

    const seoTitle = buildTournamentPageTitle({
      type: tournamentData.type,
      year: tournamentData.year,
      surface: tournamentData.surface,
      category: tournamentData.category,
      region,
    })
    const slug = tournamentData.slug || (await resolveUniqueTournamentSlug(seoTitle))

    const { data, error } = await supabase
      .from('tournaments')
      .insert({ ...tournamentData, slug })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        const fallback = await findTournamentByCombination({
          type: tournamentData.type,
          year: tournamentData.year,
          surface: tournamentData.surface,
          category: tournamentData.category,
          regionId: tournamentData.regionId ?? null,
        })
        if (fallback) throw new DuplicateTournamentError(fallback)
      }
      throw error
    }

    return { success: true, data, message: 'Campeonato creado exitosamente' }
  },

  // Actualizar un torneo
  update: async (id: string, tournamentData: Partial<Tournament>) => {
    const { data, error } = await supabase
      .from('tournaments')
      .update(tournamentData)
      .eq('id', id)
      .select()
      .single()
    
    if (error) throw error
    return { success: true, data, message: 'Campeonato actualizado exitosamente' }
  },

  // Eliminar un torneo
  delete: async (id: string) => {
    const { error } = await supabase
      .from('tournaments')
      .delete()
      .eq('id', id)
    
    if (error) throw error
    return { success: true, message: 'Campeonato eliminado exitosamente' }
  },

  // Agregar posiciones a un torneo
  addPositions: async (tournamentId: string, positions: any[]) => {
    const positionsData = positions.map(pos => ({
      tournamentId: tournamentId,
      teamId: pos.teamId,
      position: pos.position,
      points: pos.points || 0
    }))

    const { data, error } = await supabase
      .from('positions')
      .insert(positionsData)
      .select()
    
    if (error) throw error

    return { success: true, data, message: 'Posiciones agregadas exitosamente' }
  },

  // Actualizar posiciones de un torneo (elimina las existentes y agrega las nuevas)
  updatePositions: async (tournamentId: string, positions: any[]) => {
    // Primero eliminar todas las posiciones existentes
    const { error: deleteError } = await supabase
      .from('positions')
      .delete()
      .eq('tournamentId', tournamentId)
    
    if (deleteError) throw deleteError

    // Si hay posiciones nuevas, insertarlas
    if (positions && positions.length > 0) {
      const positionsData = positions.map(pos => ({
        tournamentId: tournamentId,
        teamId: pos.teamId,
        position: pos.position,
        points: pos.points || 0
      }))

      const { data, error: insertError } = await supabase
        .from('positions')
        .insert(positionsData)
        .select()
      
      if (insertError) throw insertError

      return { success: true, data, message: 'Posiciones actualizadas exitosamente' }
    } else {
      return { success: true, message: 'Posiciones eliminadas exitosamente' }
    }
  }
}


// Servicios de posiciones usando Supabase
export const positionsService = {
  // Obtener posiciones por torneo
  getByTournament: async (tournamentId: string) => {
    const { data, error } = await supabase
      .from('positions')
      .select(`
        *,
        teams(name, regions(name)),
        tournaments(name, year, type)
      `)
      .eq('tournamentId', tournamentId)
      .order('position')
    
    if (error) throw error
    return { success: true, data: data || [], message: 'Posiciones del campeonato obtenidas exitosamente' }
  },

}

// Tipos de datos para posiciones
export interface Position {
  id: string
  tournamentId: string
  teamId: string
  position: number
  points: number
  createdAt: string
  updatedAt: string
}

// Exportar supabase para uso directo
export { supabase }
