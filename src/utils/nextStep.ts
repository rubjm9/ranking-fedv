/**
 * Qué toca hacer ahora en el panel, deducido del estado de la temporada. Sin
 * acceso a datos. Es lo que guía a quien entra sin conocer el proceso.
 */
import { SUBSEASON_NAMES } from './subseasons'
import { SUBSEASON_BY_SURFACE, type RankingSurface, type Subupdate } from './coefficientCalculator'

export interface StepTournament {
  id: string
  name: string
  hasPositions: boolean
  surface?: string
  category?: string
  date?: string | null
}

export interface SeasonState {
  season: string
  subseasons: Array<{ id: Subupdate; tournaments: StepTournament[] }>
  subseasonClosed: Record<Subupdate, boolean>
  seasonClosed: boolean
}

export type NextStepKind = 'create' | 'wait' | 'results' | 'close' | 'close-season' | 'done'

export interface NextStep {
  kind: NextStepKind
  season: string
  /** Subtemporada en la que se está; `null` cuando ya están las cuatro */
  subseason: Subupdate | null
  title: string
  description: string
  /** Campeonatos a los que se refiere el paso */
  tournaments: StepTournament[]
  action?: { label: string; href: string }
}

const MODALITY_NAMES: Record<RankingSurface, string> = {
  beach_mixed: 'playa mixto',
  beach_open: 'playa open',
  beach_women: 'playa women',
  grass_mixed: 'césped mixto',
  grass_open: 'césped open',
  grass_women: 'césped women',
}

const NEW_TOURNAMENT = { label: 'Nuevo campeonato', href: '/admin/tournaments/new' }
const SEASONS_PAGE = { label: 'Ir a Temporadas y ranking', href: '/admin/seasons' }

/** `today` en formato AAAA-MM-DD. Un campeonato sin fecha se da por jugado. */
export const getNextStep = (state: SeasonState, today: string): NextStep => {
  const { season } = state
  const subseason = ([1, 2, 3, 4] as Subupdate[]).find((n) => !state.subseasonClosed[n]) ?? null

  if (subseason === null) {
    const base = { season, subseason, tournaments: [] }
    return state.seasonClosed
      ? {
          ...base,
          kind: 'done',
          title: `La temporada ${season} está completa`,
          description:
            'No queda nada pendiente. Cuando se sepan los campeonatos de la temporada siguiente, créalos y aquí aparecerá el próximo paso.',
          action: NEW_TOURNAMENT,
        }
      : {
          ...base,
          kind: 'close-season',
          title: `Cierra la temporada ${season}`,
          description:
            'Las cuatro subtemporadas están cerradas. Pulsa «Cerrar temporada» para calcular los coeficientes regionales de la siguiente.',
          action: SEASONS_PAGE,
        }
  }

  const name = SUBSEASON_NAMES[subseason]
  const tournaments = state.subseasons.find((s) => s.id === subseason)?.tournaments ?? []
  const base = { season, subseason }

  if (tournaments.length === 0) {
    return {
      ...base,
      kind: 'create',
      title: `Crea los campeonatos de ${name}`,
      description: `Todavía no hay ninguno en la temporada ${season}. Crea el de 1ª división, el de 2ª si lo hay y los regionales.`,
      tournaments: [],
      action: NEW_TOURNAMENT,
    }
  }

  const withoutResults = tournaments.filter((t) => !t.hasPositions)
  const played = withoutResults.filter((t) => !t.date || t.date.slice(0, 10) < today)
  if (played.length > 0) {
    return {
      ...base,
      kind: 'results',
      title: `Mete los resultados de ${name}`,
      description: 'Estos campeonatos ya deberían haberse jugado y no tienen resultados. Abre cada uno y añade las posiciones.',
      tournaments: played,
    }
  }
  if (withoutResults.length > 0) {
    return {
      ...base,
      kind: 'wait',
      title: `Quedan campeonatos de ${name} por jugar`,
      description: 'Ahora no hay nada que hacer. Cuando termine cada uno, ábrelo y añade las posiciones.',
      tournaments: withoutResults,
    }
  }

  const missing = (Object.keys(SUBSEASON_BY_SURFACE) as RankingSurface[]).filter(
    (surface) =>
      SUBSEASON_BY_SURFACE[surface] === subseason &&
      !tournaments.some((t) => `${t.surface}_${t.category}`.toLowerCase() === surface)
  )
  const warning = missing.length
    ? ` Atención: no hay ningún campeonato de ${missing.map((m) => MODALITY_NAMES[m]).join(' ni de ')}.`
    : ''
  return {
    ...base,
    kind: 'close',
    title: `Cierra ${name}`,
    description: `Todos los campeonatos creados tienen resultados. Comprueba que no falta ninguno y pulsa «Cerrar subtemporada»: el ranking público se actualizará.${warning}`,
    tournaments: [],
    action: SEASONS_PAGE,
  }
}
