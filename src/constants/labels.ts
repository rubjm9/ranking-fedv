/**
 * Terminología única de la parte pública.
 *
 * Superficies en español (Playa / Césped) y categorías según la convención
 * FEDV (Mixto / Open / Women). Cualquier texto visible debe salir de aquí para
 * no volver a mezclar «Beach», «Grass» o «Mixed» con «Mixto».
 */

export type SurfaceCode = 'BEACH' | 'GRASS' | 'INDOOR'
export type CategoryCode = 'MIXED' | 'OPEN' | 'WOMEN'
export type ModalityKey =
  | 'beach_mixed'
  | 'beach_open'
  | 'beach_women'
  | 'grass_mixed'
  | 'grass_open'
  | 'grass_women'

export const SURFACE_LABEL: Record<string, string> = {
  BEACH: 'Playa',
  GRASS: 'Césped',
  INDOOR: 'Pista',
  beach: 'Playa',
  grass: 'Césped',
  indoor: 'Pista',
}

export const CATEGORY_LABEL: Record<string, string> = {
  MIXED: 'Mixto',
  OPEN: 'Open',
  WOMEN: 'Women',
  mixed: 'Mixto',
  open: 'Open',
  women: 'Women',
}

export const TOURNAMENT_TYPE_LABEL: Record<string, string> = {
  CE1: 'CE 1ª división',
  CE2: 'CE 2ª división',
  REGIONAL: 'Regional',
  INTERNATIONAL: 'Internacional',
}

export const TOURNAMENT_TYPE_LONG_LABEL: Record<string, string> = {
  CE1: 'Campeonato de España · 1ª división',
  CE2: 'Campeonato de España · 2ª división',
  REGIONAL: 'Campeonato regional',
  INTERNATIONAL: 'Campeonato internacional',
}

export const MODALITY_KEYS: ModalityKey[] = [
  'beach_mixed',
  'beach_open',
  'beach_women',
  'grass_mixed',
  'grass_open',
  'grass_women',
]

export const MODALITY_LABEL: Record<ModalityKey, string> = {
  beach_mixed: 'Playa Mixto',
  beach_open: 'Playa Open',
  beach_women: 'Playa Women',
  grass_mixed: 'Césped Mixto',
  grass_open: 'Césped Open',
  grass_women: 'Césped Women',
}

/** Nombre del ranking que suma las seis modalidades. */
export const GENERAL_RANKING_LABEL = 'Ranking general'

export const surfaceLabel = (code?: string | null) => (code ? SURFACE_LABEL[code] ?? code : '—')
export const categoryLabel = (code?: string | null) => (code ? CATEGORY_LABEL[code] ?? code : '—')
export const tournamentTypeLabel = (code?: string | null) =>
  code ? TOURNAMENT_TYPE_LABEL[code] ?? code : '—'
export const modalityLabel = (key?: string | null) =>
  key ? MODALITY_LABEL[key as ModalityKey] ?? key : '—'

/** Superficie de una clave de modalidad (`beach_open` → `BEACH`). */
export const modalitySurface = (key: string): SurfaceCode =>
  key.startsWith('beach') ? 'BEACH' : 'GRASS'
