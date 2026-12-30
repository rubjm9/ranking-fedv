/**
 * Supabase en memoria para probar los servicios sin red. Reproduce lo que más
 * nos afecta: el recorte a `maxRows` filas y que un upsert conserva las columnas
 * que no se envían.
 */
type Row = Record<string, any>

export const createFakeSupabase = (tables: Record<string, Row[]>, maxRows = 1000) => {
  const value = (row: Row, path: string) => path.split('.').reduce<any>((v, key) => v?.[key], row)

  const from = (table: string) => {
    let rows = [...(tables[table] ??= [])]
    let range: [number, number] = [0, Infinity]
    const orders: Array<[string, boolean]> = []

    const run = () => {
      const sorted = [...rows].sort((a, b) => {
        for (const [column, ascending] of orders) {
          const [x, y] = [value(a, column), value(b, column)]
          if (x !== y) return (x < y ? -1 : 1) * (ascending ? 1 : -1)
        }
        return 0
      })
      return sorted.slice(range[0], Math.min(range[1] + 1, range[0] + maxRows)).map((row) => ({ ...row }))
    }

    let patch: Row | null = null
    const matching = () => {
      if (patch) rows.forEach((row) => Object.assign(row, patch))
      return run()
    }

    const query: any = {
      select: () => query,
      eq: (c: string, v: unknown) => ((rows = rows.filter((r) => value(r, c) === v)), query),
      in: (c: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(value(r, c)))), query),
      gt: (c: string, v: number) => ((rows = rows.filter((r) => value(r, c) > v)), query),
      not: (c: string, _op: 'is', v: unknown) => ((rows = rows.filter((r) => (value(r, c) ?? null) !== v)), query),
      order: (c: string, o?: { ascending?: boolean }) => (orders.push([c, o?.ascending ?? true]), query),
      range: (a: number, b: number) => ((range = [a, b]), query),
      limit: (n: number) => ((range = [0, n - 1]), query),
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      update: (values: Row) => ((patch = values), query),
      insert: async (input: Row) => {
        tables[table].push({ id: `${table}-${tables[table].length + 1}`, ...input })
        return { error: null }
      },
      upsert: (input: Row[], options?: { onConflict?: string }) => {
        const keys = (options?.onConflict ?? 'id').split(',')
        rows = input.map((item) => {
          const existing = tables[table].find((r) => keys.every((k) => r[k] === item[k]))
          if (existing) return Object.assign(existing, item)
          const created = { ...item }
          tables[table].push(created)
          return created
        })
        return query
      },
      then: (resolve: any, reject: any) => Promise.resolve({ data: matching(), error: null }).then(resolve, reject),
    }
    return query
  }

  return { from }
}
