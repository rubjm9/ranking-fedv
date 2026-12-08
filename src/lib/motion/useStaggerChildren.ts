import { DependencyList, RefObject } from 'react'
import { gsap, useGSAP, EASE, REDUCED_MOTION_QUERY } from './gsap'

/**
 * Entrada en cascada de los hijos que casan con `selector` cada vez que
 * cambian las dependencias (p. ej. al cambiar de modalidad o de temporada).
 * Pensado para filas de tabla y listas: el usuario percibe el cambio de datos.
 */
export function useStaggerChildren(
  scopeRef: RefObject<HTMLElement>,
  selector: string,
  deps: DependencyList
): void {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`not ${REDUCED_MOTION_QUERY}`, () => {
        const items = scopeRef.current?.querySelectorAll(selector)
        if (!items?.length) return
        gsap.from(Array.from(items).slice(0, 24), {
          autoAlpha: 0,
          y: 10,
          duration: 0.55,
          ease: EASE.out,
          stagger: 0.03,
          clearProps: 'transform,opacity,visibility',
        })
      })
      return () => mm.revert()
    },
    { scope: scopeRef, dependencies: [...deps], revertOnUpdate: true }
  )
}
