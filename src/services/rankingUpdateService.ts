/**
 * Las tres operaciones del panel sobre el ranking: cerrar (o recalcular) una
 * subtemporada, cerrar la temporada y, solo para corregir, recalcularlo todo.
 */

import seasonPointsService from './seasonPointsService'
import teamSeasonRankingsService from './teamSeasonRankingsService'
import seasonService from './seasonService'
import rankingStateService from './rankingStateService'
import publishedSeasonsService from './publishedSeasonsService'
import { SUBSEASON_NAMES, getCloseSeasonBlockReason } from '@/utils/subseasons'
import type { Subupdate } from '@/utils/coefficientCalculator'

export interface UpdateStepResult {
  success: boolean
  message: string
}

export interface UpdateResult {
  success: boolean
  message: string
  steps: {
    recomputePositions: UpdateStepResult & { updated?: number }
    regionalCoefficients: UpdateStepResult & { seasonsProcessed?: number; totalSaved?: number }
    regenerateSeasons: UpdateStepResult & { seasons: string[] }
    rebuildRankings: UpdateStepResult & { totalUpdated: number }
  }
}

const emptySteps = (): UpdateResult['steps'] => ({
  recomputePositions: { success: false, message: '', updated: 0 },
  regionalCoefficients: { success: false, message: '', seasonsProcessed: 0, totalSaved: 0 },
  regenerateSeasons: { success: false, message: '', seasons: [] },
  rebuildRankings: { success: false, message: '', totalUpdated: 0 },
})

/** Los cálculos ya están guardados: que falle el aviso no invalida el resultado. */
const updateNotice = async (action: () => Promise<void>): Promise<void> => {
  try {
    await action()
  } catch (error) {
    console.warn('No se pudo actualizar el aviso de ranking desactualizado:', error)
  }
}

const rankingUpdateService = {
  /**
   * Cierra una subtemporada, o la recalcula si ya estaba cerrada, con todos los
   * pasos: puntos de cada puesto, puntos de la temporada, puestos por modalidad y
   * ranking global. El orden de cierre se comprueba antes, en la pantalla.
   */
  async closeSubseason(season: string, subseason: Subupdate): Promise<UpdateStepResult> {
    // Una corrección pendiente en una subtemporada anterior cambiaría también esta.
    const earlier = await rankingStateService.getPendingBefore(season, subseason)
    if (earlier) {
      return {
        success: false,
        message: `Antes hay que pulsar «Recalcular» en ${SUBSEASON_NAMES[earlier]} ${season}: hay resultados cambiados`,
      }
    }

    const steps = [
      () => seasonPointsService.recomputePositionPoints(season),
      () => seasonPointsService.calculateAndSaveSeasonPoints(season, undefined, { resetMissing: true }),
      () => seasonPointsService.calculateSubseasonRankings(season, subseason),
      () => teamSeasonRankingsService.closeSubseason(season, subseason),
    ]
    for (const step of steps) {
      const result = await step()
      if (!result.success) return { success: false, message: result.message }
    }
    await updateNotice(() => rankingStateService.clearSubseason(season, subseason))
    return { success: true, message: `${SUBSEASON_NAMES[subseason]} ${season}: ranking actualizado` }
  },

  /**
   * Cierra la temporada: con las cuatro subtemporadas cerradas, calcula los
   * coeficientes regionales que se aplicarán la temporada siguiente.
   */
  async closeSeason(season: string): Promise<UpdateStepResult> {
    const published = await publishedSeasonsService.getPublished({ fresh: true })
    const blockReason = getCloseSeasonBlockReason(season, published)
    if (blockReason) return { success: false, message: blockReason }

    const result = await seasonService.calculateAndSaveRegionalCoefficients(season)
    if (result.saved === 0 || result.failed > 0) {
      return {
        success: false,
        message: `No se han podido guardar los coeficientes regionales de ${season}${result.errors.length ? `: ${result.errors.join('; ')}` : ''}`,
      }
    }
    return {
      success: true,
      message: `Temporada ${season} cerrada: ${result.saved} coeficientes regionales listos para la siguiente`,
    }
  },

  /**
   * Recalcula todas las temporadas, también las cerradas: posiciones → coeficientes regionales → puntos por temporada → rankings públicos
   */
  async rebuildEverything(): Promise<UpdateResult> {
    console.log('🚀 Recalculando todo el ranking...')

    const result: UpdateResult = {
      success: false,
      message: '',
      steps: emptySteps(),
    }

    try {
      console.log('🧮 Paso 1: Recalculando puntos de posiciones...')
      const recomputeResult = await seasonPointsService.recomputePositionPoints()
      result.steps.recomputePositions = {
        success: recomputeResult.success,
        message: recomputeResult.message,
        updated: recomputeResult.updated,
      }
      if (!recomputeResult.success) {
        result.message = `Error en posiciones: ${recomputeResult.message}`
        return result
      }

      console.log('📊 Paso 2: Recalculando coeficientes regionales...')
      const coeffResults = await seasonService.backfillRegionalCoefficients()
      const totalSaved = coeffResults.reduce((sum, r) => sum + r.count, 0)
      result.steps.regionalCoefficients = {
        success: true,
        message:
          coeffResults.length > 0
            ? `${totalSaved} coeficientes guardados en ${coeffResults.length} temporadas`
            : 'No había temporadas con datos para coeficientes',
        seasonsProcessed: coeffResults.length,
        totalSaved,
      }

      console.log('📅 Paso 3: Regenerando puntos por temporada...')
      const regenerateResult = await seasonPointsService.regenerateAllSeasons()
      result.steps.regenerateSeasons = {
        success: regenerateResult.success,
        message: regenerateResult.message,
        seasons: regenerateResult.seasons,
      }
      if (!regenerateResult.success) {
        result.message = `Error regenerando temporadas: ${regenerateResult.message}`
        return result
      }

      console.log('🏆 Paso 4: Reconstruyendo rankings públicos...')
      const rankingsResult = await teamSeasonRankingsService.recalculateAllSeasons()
      result.steps.rebuildRankings = {
        success: rankingsResult.success,
        message: rankingsResult.message,
        totalUpdated: rankingsResult.totalUpdated,
      }
      if (!rankingsResult.success) {
        result.message = `Error reconstruyendo rankings: ${rankingsResult.message}`
        return result
      }

      result.success = true
      result.message = `Recálculo completado: ${regenerateResult.seasons.length} temporadas, ${rankingsResult.totalUpdated} registros de ranking`

      await updateNotice(() => rankingStateService.clearAll())
      console.log('🎉 Recálculo completo finalizado')
      return result
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Error desconocido'
      console.error('❌ Error al recalcular todo:', error)
      result.message = `Error crítico: ${message}`
      return result
    }
  },
}

export default rankingUpdateService
