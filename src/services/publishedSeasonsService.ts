/**
 * Qué subtemporadas están cerradas.
 *
 * Una subtemporada está cerrada cuando su ranking global está guardado en
 * `team_season_rankings` (`subupdate_N_global_rank`). Es la misma señal que usa
 * la web para decidir qué ranking enseña.
 */
import { supabase } from './supabaseService'
import { fetchAllRows } from '@/utils/fetchAllRows'
import type { Subupdate } from '@/utils/coefficientCalculator'
import type { PublishedSeasons } from '@/utils/subseasons'

const CACHE_MS = 60_000
let cached: { at: number; value: Promise<PublishedSeasons> } | null = null

const load = async (): Promise<PublishedSeasons> => {
  if (!supabase) throw new Error('Supabase no está configurado')

  const rows = await fetchAllRows<Record<string, unknown>>((from, to) =>
    supabase
      .from('team_season_rankings')
      .select(
        'team_id, season, subupdate_1_global_rank, subupdate_2_global_rank, subupdate_3_global_rank, subupdate_4_global_rank'
      )
      .order('season', { ascending: false })
      .order('team_id', { ascending: true })
      .range(from, to)
  )

  const published = new Map<string, Subupdate>()
  rows.forEach((row) => {
    const season = row.season as string
    const last = ([4, 3, 2, 1] as Subupdate[]).find((n) => row[`subupdate_${n}_global_rank`] != null)
    if (last && last > (published.get(season) ?? 0)) published.set(season, last)
  })
  return published
}

const publishedSeasonsService = {
  /** Con `fresh` se ignora la caché; imprescindible antes de escribir. */
  getPublished(options: { fresh?: boolean } = {}): Promise<PublishedSeasons> {
    if (options.fresh || !cached || Date.now() - cached.at > CACHE_MS) {
      const value = load()
      cached = { at: Date.now(), value }
      // Un fallo puntual no debe quedarse en caché.
      value.catch(() => {
        if (cached?.value === value) cached = null
      })
    }
    return cached.value
  },

  clearCache(): void {
    cached = null
  },
}

export default publishedSeasonsService
