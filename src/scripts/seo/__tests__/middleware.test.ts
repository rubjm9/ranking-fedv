import { describe, it, expect, vi, beforeEach } from 'vitest'
import middleware from '../../../../middleware'

const slugMap = {
  teams: { '136': 'polbo' },
  regions: {},
  tournaments: { '99': 'campeonato-regional-nordeste-playa-mixto-2023-24' },
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(slugMap), { status: 200 }))
  )
})

describe('middleware de redirección id → slug', () => {
  it('redirige con 301 un id numérico de campeonato a su slug', async () => {
    const response = await middleware(new Request('https://ranking.fedv.es/campeonatos/99'))
    expect(response?.status).toBe(301)
    expect(response?.headers.get('location')).toBe(
      'https://ranking.fedv.es/campeonatos/campeonato-regional-nordeste-playa-mixto-2023-24'
    )
  })

  it('redirige un id numérico de equipo conservando la query', async () => {
    const response = await middleware(new Request('https://ranking.fedv.es/equipos/136?season=2024-25'))
    expect(response?.status).toBe(301)
    expect(response?.headers.get('location')).toBe('https://ranking.fedv.es/equipos/polbo?season=2024-25')
  })

  it('no toca URLs que ya usan slug ni ids desconocidos', async () => {
    expect(await middleware(new Request('https://ranking.fedv.es/equipos/polbo'))).toBeUndefined()
    expect(await middleware(new Request('https://ranking.fedv.es/campeonatos/12345'))).toBeUndefined()
  })
})
