interface PageResult<T> {
  data: T[] | null
  error: unknown
}

const PAGE_SIZE = 1000

/**
 * Lee todas las filas de una consulta de Supabase, página a página.
 *
 * PostgREST recorta en silencio las respuestas largas (1.000 filas por defecto,
 * configurable por proyecto). Se avanza según lo recibido y se termina con una
 * página vacía, de modo que funciona aunque el máximo del proyecto sea menor.
 *
 * La consulta debe llevar un orden estable y único; si no, las páginas podrían
 * repetir u omitir filas.
 */
export async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await fetchPage(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw error
    if (!data?.length) return rows
    rows.push(...data)
  }
}
