import { RefObject, useEffect } from 'react'
import { gsap, ScrollTrigger, EASE, prefersReducedMotion } from './gsap'

/**
 * Revela con un fundido ascendente cualquier elemento marcado con
 * `data-reveal` dentro de `rootRef`, en cascada si entran a la vez.
 *
 * Funciona por observación del DOM, así que las páginas no tienen que llevar
 * la cuenta de cuándo llegan sus datos: basta con marcar los elementos. Cada
 * elemento se anima una sola vez (`data-reveal-init`).
 *
 * Variantes: `data-reveal` (sube 24px), `data-reveal="fade"` (solo opacidad),
 * `data-reveal="scale"` (crece desde 96%).
 */
export function useAutoReveal(rootRef: RefObject<HTMLElement>): void {
  useEffect(() => {
    const root = rootRef.current
    if (!root || prefersReducedMotion()) return

    let frame = 0
    let refreshTimer = 0
    const triggers: ScrollTrigger[] = []

    const fromVars = (el: Element): gsap.TweenVars => {
      const kind = (el as HTMLElement).dataset.reveal
      if (kind === 'fade') return { autoAlpha: 0 }
      if (kind === 'scale') return { autoAlpha: 0, scale: 0.96 }
      return { autoAlpha: 0, y: 24 }
    }

    const scan = () => {
      frame = 0
      const pending = Array.from(
        root.querySelectorAll<HTMLElement>('[data-reveal]:not([data-reveal-init])')
      )
      if (!pending.length) return

      pending.forEach((el) => {
        el.setAttribute('data-reveal-init', '')
        gsap.set(el, fromVars(el))
      })

      triggers.push(
        ...ScrollTrigger.batch(pending, {
          start: 'top 92%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.8,
              ease: EASE.out,
              stagger: 0.07,
              overwrite: true,
              clearProps: 'transform,opacity,visibility',
            }),
        })
      )
    }

    // Los datos llegan después del primer pintado y cambian la altura de la
    // página: sin refresh, los disparadores ya creados conservan posiciones
    // viejas y un elemento visible podría quedarse oculto hasta seguir bajando.
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 200)
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(scan)
      scheduleRefresh()
    }

    schedule()
    const observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, subtree: true })

    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      window.clearTimeout(refreshTimer)
      triggers.forEach((t) => t.kill())
      root.querySelectorAll<HTMLElement>('[data-reveal-init]').forEach((el) => {
        el.removeAttribute('data-reveal-init')
        gsap.set(el, { clearProps: 'transform,opacity,visibility' })
      })
    }
  }, [rootRef])
}
