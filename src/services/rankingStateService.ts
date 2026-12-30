/**
 * Aviso «Ranking desactualizado»: hay cambios en resultados de una subtemporada
 * ya cerrada que el ranking todavía no recoge.
 *
 * Se guarda en una única fila de `admin_notifications`. En `metadata.pending` va
 * lo que falta por recalcular, para poder quitar el aviso justo cuando se hace.
 */
import { supabase } from './supabaseService'
import publishedSeasonsService from './publishedSeasonsService'
import { formatSeasonFromYear } from '@/utils/rankingCalculations'
import type { Subupdate } from '@/utils/coefficientCalculator'
import {
  SUBSEASON_NAMES,
  getPendingRecalculation,
  getSubseasonFromTournament,
} from '@/utils/subseasons'

const FINGERPRINT = 'ranking_stale_global_null_null'
const ALL = 'all'

export interface RankingState {
  isDirty: boolean
  message: string | null
}

export interface EditedTournament {
  year: number
  surface: string
  category: string
}

const pendingKey = (season: string, subseason: Subupdate) => `${season}:${subseason}`

const buildMessage = (pending: string[]): string => {
  if (pending.includes(ALL)) {
    return 'Han cambiado resultados que ya contaban en temporadas cerradas. Hay que usar «Recalcular todo», disponible para administradores.'
  }
  const names = pending.map((key) => {
    const [season, subseason] = key.split(':')
    return `${SUBSEASON_NAMES[Number(subseason) as Subupdate]} ${season}`
  })
  return `Han cambiado resultados de una subtemporada ya cerrada. Pulsa «Recalcular» en: ${names.join(', ')}.`
}

const readNotice = async (): Promise<{ id: string; pending: string[] | null; message: string } | null> => {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('admin_notifications')
    .select('id, status, message, metadata')
    .eq('fingerprint', FINGERPRINT)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  if (data.status !== 'pending') return { id: data.id, pending: null, message: data.message }
  // Los avisos anteriores a este formato no dicen qué falta: se dan por «todo».
  const pending = (data.metadata as { pending?: string[] } | null)?.pending
  return { id: data.id, pending: pending?.length ? pending : [ALL], message: data.message }
}

const writeNotice = async (id: string | undefined, pending: string[]): Promise<void> => {
  if (!supabase) return
  const payload = {
    type: 'ranking_stale',
    title: 'Ranking desactualizado',
    message: buildMessage(pending),
    status: 'pending',
    action_url: '/admin/seasons',
    action_label: 'Ir a Temporadas y ranking',
    fingerprint: FINGERPRINT,
    metadata: { pending },
    read_at: null,
    resolved_at: null,
  }
  const { error } = id
    ? await supabase.from('admin_notifications').update(payload).eq('id', id)
    : await supabase.from('admin_notifications').insert(payload)
  if (error) throw error
}

const rankingStateService = {
  async getRankingState(): Promise<RankingState> {
    try {
      const notice = await readNotice()
      return notice?.pending
        ? { isDirty: true, message: buildMessage(notice.pending) }
        : { isDirty: false, message: null }
    } catch (error) {
      console.warn('No se pudo leer el aviso de ranking desactualizado:', error)
      return { isDirty: false, message: null }
    }
  },

  /** Primera subtemporada anterior de esa temporada con cambios sin recalcular. */
  async getPendingBefore(season: string, subseason: Subupdate): Promise<Subupdate | null> {
    const pending = (await readNotice())?.pending ?? []
    return ([1, 2, 3] as Subupdate[]).find((n) => n < subseason && pending.includes(pendingKey(season, n))) ?? null
  },

  /**
   * Anota qué hay que recalcular tras tocar uno o varios campeonatos. Los de una
   * subtemporada abierta no generan aviso: sus resultados entran al cerrarla.
   */
  async markAfterEdit(edited: EditedTournament[]): Promise<void> {
    if (!supabase) return
    try {
      const published = await publishedSeasonsService.getPublished({ fresh: true }).catch(() => null)
      const changes = edited.flatMap((t) => {
        const subseason = getSubseasonFromTournament(t.surface, t.category)
        if (!subseason) return []
        const season = formatSeasonFromYear(t.year)
        const scope = published ? getPendingRecalculation(season, subseason, published) : 'all'
        if (scope === 'none') return []
        return [scope === 'all' ? ALL : pendingKey(season, subseason)]
      })
      if (changes.length === 0) return

      const notice = await readNotice()
      await writeNotice(notice?.id, [...new Set([...(notice?.pending ?? []), ...changes])])
    } catch (error) {
      console.warn('No se pudo marcar el ranking como desactualizado:', error)
    }
  },

  /** Quita del aviso la subtemporada recién calculada; si no queda nada, lo cierra. */
  async clearSubseason(season: string, subseason: Subupdate): Promise<void> {
    const notice = await readNotice()
    if (!notice?.pending?.includes(pendingKey(season, subseason))) return
    const rest = notice.pending.filter((key) => key !== pendingKey(season, subseason))
    if (rest.length > 0) await writeNotice(notice.id, rest)
    else await rankingStateService.clearAll()
  },

  async clearAll(): Promise<void> {
    if (!supabase) return
    const { error } = await supabase
      .from('admin_notifications')
      .update({ status: 'resolved', resolved_at: new Date().toISOString() })
      .eq('fingerprint', FINGERPRINT)
      .eq('status', 'pending')
    if (error) throw error
  },
}

export default rankingStateService
