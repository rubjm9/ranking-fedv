import { describe, expect, it } from 'vitest'
import { getNextStep, type SeasonState, type StepTournament } from '@/utils/nextStep'

const TODAY = '2026-12-30'
const t = (over: Partial<StepTournament> = {}): StepTournament => ({
  id: 'x',
  name: 'CE1',
  hasPositions: true,
  surface: 'BEACH',
  category: 'MIXED',
  date: '2026-12-13',
  ...over,
})
const state = (closed: number, tournaments: StepTournament[] = [], seasonClosed = false): SeasonState => ({
  season: '2026-27',
  subseasons: ([1, 2, 3, 4] as const).map((id) => ({ id, tournaments: id === closed + 1 ? tournaments : [] })),
  subseasonClosed: { 1: closed >= 1, 2: closed >= 2, 3: closed >= 3, 4: closed >= 4 },
  seasonClosed,
})

describe('qué toca ahora', () => {
  it('crear los campeonatos si no hay ninguno', () => {
    expect(getNextStep(state(0), TODAY)).toMatchObject({ kind: 'create', subseason: 1 })
  })

  it('meter solo los resultados de los ya jugados', () => {
    const step = getNextStep(
      state(0, [
        t(),
        t({ id: 'jugado', hasPositions: false }),
        t({ id: 'sin-fecha', hasPositions: false, date: null }),
        t({ id: 'futuro', hasPositions: false, date: '2027-01-10' }),
      ]),
      TODAY
    )
    expect(step.kind).toBe('results')
    expect(step.tournaments.map((x) => x.id)).toEqual(['jugado', 'sin-fecha'])
  })

  it('esperar si solo faltan los que no se han jugado, también el mismo día', () => {
    const step = getNextStep(state(0, [t(), t({ hasPositions: false, date: `${TODAY}T00:00:00+00:00` })]), TODAY)
    expect(step.kind).toBe('wait')
  })

  it('cerrar cuando están todos, avisando de la modalidad que no tiene campeonato', () => {
    expect(getNextStep(state(0, [t()]), TODAY)).toMatchObject({ kind: 'close', subseason: 1 })
    expect(getNextStep(state(0, [t()]), TODAY).description).not.toContain('Atención')
    const second = getNextStep(state(1, [t({ category: 'OPEN' })]), TODAY)
    expect(second.subseason).toBe(2)
    expect(second.description).toContain('no hay ningún campeonato de playa women')
  })

  it('tras las cuatro, cerrar la temporada y después nada', () => {
    expect(getNextStep(state(4), TODAY).kind).toBe('close-season')
    expect(getNextStep(state(4, [], true), TODAY).kind).toBe('done')
  })
})
