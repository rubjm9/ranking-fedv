import { RefObject } from 'react'
import { gsap, useGSAP, EASE, REDUCED_MOTION_QUERY } from './gsap'

/**
 * Coreografía de entrada de un héroe: los elementos `data-hero-item` suben en
 * cascada y las palabras `data-hero-word` emergen desde su máscara.
 */
export function useHeroIntro(scopeRef: RefObject<HTMLElement>): void {
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`not ${REDUCED_MOTION_QUERY}`, () => {
        const tl = gsap.timeline({ defaults: { ease: EASE.out } })
        tl.from('[data-hero-word]', { yPercent: 110, duration: 1, stagger: 0.06 }, 0)
        tl.from('[data-hero-item]', { autoAlpha: 0, y: 18, duration: 0.9, stagger: 0.08 }, 0.1)
        tl.from('[data-hero-glow]', { autoAlpha: 0, scale: 0.85, duration: 1.6, ease: 'power2.out' }, 0)
      })
      return () => mm.revert()
    },
    { scope: scopeRef }
  )
}
