import { useQuery } from '@tanstack/react-query'
import subseasonAdminService, { type SubseasonMonitorData } from '@/services/subseasonAdminService'
import { getNextStep, type NextStep } from '@/utils/nextStep'

export interface PanelStatus {
  monitor: SubseasonMonitorData
  step: NextStep
}

const getToday = () => new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD en hora local

/** Temporada en la que hay trabajo y qué toca hacer en ella. */
export const useNextStep = () =>
  useQuery<PanelStatus>({
    queryKey: ['panel-next-step'],
    queryFn: async () => {
      const monitor = await subseasonAdminService.getMonitorData(await subseasonAdminService.getWorkSeason())
      return { monitor, step: getNextStep(monitor, getToday()) }
    },
    // Los campeonatos se editan en otras pantallas: al volver, siempre al día.
    staleTime: 0,
    refetchOnMount: 'always',
  })
