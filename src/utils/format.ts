/**
 * Formateadores compartidos de la parte pública. Sustituyen las copias que
 * cada página tenía de `formatSeason`, el ordinal, etc.
 */

/** 2025 → «2025-26». */
export const seasonFromYear = (year: number): string =>
  `${year}-${String((year + 1) % 100).padStart(2, '0')}`

/** Normaliza «2025/26», «2025-2026» o «2025-26» a «2025-26». */
export const formatSeason = (season?: string | null): string => {
  if (!season) return '—'
  const m = String(season).match(/^(\d{4})\D+(\d{2,4})$/)
  if (!m) return String(season)
  return `${m[1]}-${m[2].slice(-2)}`
}

/** Ordinal en español con «º»: 1 → «1º». */
export const ordinal = (n?: number | null): string => (n == null ? '—' : `${n}º`)

export type Medal = 'gold' | 'silver' | 'bronze'

export const medalFor = (position?: number | null): Medal | null =>
  position === 1 ? 'gold' : position === 2 ? 'silver' : position === 3 ? 'bronze' : null

/** Fecha corta: «12 oct 2026». */
export const formatDateShort = (iso?: string | null): string => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
}

/** Rango de fechas compacto: «12–14 oct 2026» o «30 oct – 2 nov 2026». */
export const formatDateRange = (start?: string | null, end?: string | null): string => {
  if (!start) return '—'
  const a = new Date(start)
  const b = end ? new Date(end) : null
  if (Number.isNaN(a.getTime())) return '—'
  if (!b || Number.isNaN(b.getTime()) || a.toDateString() === b.toDateString()) return formatDateShort(start)
  const month = (d: Date) => d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()}–${b.getDate()} ${month(b)} ${b.getFullYear()}`
  }
  return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
}
