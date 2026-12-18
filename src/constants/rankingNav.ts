/**
 * Navegación del ranking como una matriz superficie × categoría.
 *
 * Las 12 combinaciones coinciden exactamente con los slugs de
 * `/ranking/:surface` que ya existían, así que las URL (y la SEO) no cambian:
 * solo cambia cómo se eligen.
 */

export type SurfaceAxis = 'all' | 'beach' | 'grass'
export type CategoryAxis = 'all' | 'mixed' | 'open' | 'women'

export const SURFACE_AXES: SurfaceAxis[] = ['all', 'beach', 'grass']
export const CATEGORY_AXES: CategoryAxis[] = ['all', 'mixed', 'open', 'women']

export const RANKING_SLUG_MATRIX: Record<SurfaceAxis, Record<CategoryAxis, string>> = {
  all: { all: 'general', mixed: 'mixto', open: 'open', women: 'women' },
  beach: { all: 'playa', mixed: 'beach-mixed', open: 'beach-open', women: 'beach-women' },
  grass: { all: 'cesped', mixed: 'grass-mixed', open: 'grass-open', women: 'grass-women' },
}

export const SURFACE_AXIS_LABEL: Record<SurfaceAxis, string> = {
  all: 'Ambas',
  beach: 'Playa',
  grass: 'Césped',
}

export const CATEGORY_AXIS_LABEL: Record<CategoryAxis, string> = {
  all: 'Todas',
  mixed: 'Mixto',
  open: 'Open',
  women: 'Women',
}

export const slugToAxes = (slug?: string | null): { surface: SurfaceAxis; category: CategoryAxis } | null => {
  if (!slug) return null
  for (const s of SURFACE_AXES) {
    for (const c of CATEGORY_AXES) {
      if (RANKING_SLUG_MATRIX[s][c] === slug) return { surface: s, category: c }
    }
  }
  return null
}

/** Nombre corto y legible de una combinación: «Playa · Mixto», «Ranking general». */
export const rankingShortLabel = (surface: SurfaceAxis, category: CategoryAxis): string => {
  if (surface === 'all' && category === 'all') return 'Ranking general'
  if (surface === 'all') return `${CATEGORY_AXIS_LABEL[category]} · ambas superficies`
  if (category === 'all') return `${SURFACE_AXIS_LABEL[surface]} · todas las categorías`
  return `${SURFACE_AXIS_LABEL[surface]} ${CATEGORY_AXIS_LABEL[category]}`
}

export const rankingPath = (slug: string) => `/ranking/${slug}`

/** Los seis rankings reales (superficie × categoría), agrupados por superficie. */
export const RANKING_MAIN: {
  surface: Exclude<SurfaceAxis, 'all'>
  label: string
  items: { slug: string; category: Exclude<CategoryAxis, 'all'>; label: string }[]
}[] = (['beach', 'grass'] as const).map((surface) => ({
  surface,
  label: SURFACE_AXIS_LABEL[surface],
  items: (['mixed', 'open', 'women'] as const).map((category) => ({
    slug: RANKING_SLUG_MATRIX[surface][category],
    category,
    label: `${SURFACE_AXIS_LABEL[surface]} ${CATEGORY_AXIS_LABEL[category]}`,
  })),
}))

/** El ranking que suma las seis modalidades. */
export const RANKING_GLOBAL = {
  slug: RANKING_SLUG_MATRIX.all.all,
  label: 'Ranking global',
  hint: 'Las seis modalidades sumadas',
}

/**
 * Rankings combinados: suman varias modalidades. Son informativos, así que el
 * menú los muestra con menos peso que los seis principales.
 */
export const RANKING_COMBINED: { slug: string; label: string; hint: string }[] = [
  { slug: RANKING_SLUG_MATRIX.beach.all, label: 'Playa', hint: 'Mixto + Open + Women' },
  { slug: RANKING_SLUG_MATRIX.grass.all, label: 'Césped', hint: 'Mixto + Open + Women' },
  { slug: RANKING_SLUG_MATRIX.all.mixed, label: 'Mixto', hint: 'Playa + césped' },
  { slug: RANKING_SLUG_MATRIX.all.open, label: 'Open', hint: 'Playa + césped' },
  { slug: RANKING_SLUG_MATRIX.all.women, label: 'Women', hint: 'Playa + césped' },
]
