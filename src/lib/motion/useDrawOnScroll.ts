import { DependencyList, RefObject } from 'react'
import { gsap, useGSAP, ScrollTrigger, REDUCED_MOTION_QUERY } from './gsap'

/**
 * Dibuja los trazos SVG (líneas de gráficas, curvas explicativas) al entrar en
 * pantalla. Afecta a `path[data-draw]` y a las curvas de Recharts.
 */
export function useDrawOnScroll(scopeRef: RefObject<HTMLElement>, deps: DependencyList = []): void {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`not ${REDUCED_MOTION_QUERY}`, () => {
        const root = scopeRef.current
        if (!root) return
        const paths = Array.from(
          root.querySelectorAll<SVGPathElement>('path[data-draw], .recharts-line-curve')
        )
        if (!paths.length) return
        paths.forEach((p) => {
          const len = p.getTotalLength?.() || 0
          if (!len) return
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len })
        })
        ScrollTrigger.create({
          trigger: root,
          start: 'top 85%',
          once: true,
          onEnter: () =>
            gsap.to(paths, {
              strokeDashoffset: 0,
              duration: 1.6,
              ease: 'power2.inOut',
              stagger: 0.12,
              onComplete: () => gsap.set(paths, { clearProps: 'strokeDasharray,strokeDashoffset' }),
            }),
        })
      })
      return () => mm.revert()
    },
    { scope: scopeRef, dependencies: [...deps], revertOnUpdate: true }
  )
}
