import { expect, it } from 'vitest'
import { fetchAllRows } from '@/utils/fetchAllRows'

const source = Array.from({ length: 2345 }, (_, i) => i)

it.each([1000, 300])('lee todo aunque el servidor recorte a %i filas', async (max) => {
  const rows = await fetchAllRows<number>(async (from, to) => ({
    data: source.slice(from, Math.min(to + 1, from + max)),
    error: null,
  }))
  expect(rows).toEqual(source)
})

it('un error a mitad de lectura no devuelve datos parciales', async () => {
  await expect(
    fetchAllRows(async (from) =>
      from === 0 ? { data: source.slice(0, 1000), error: null } : { data: null, error: new Error('red') }
    )
  ).rejects.toThrow('red')
})
