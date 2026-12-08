import React, { useEffect, useRef, useState } from 'react'
import { cn } from '@/utils/cn'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

export interface SectionNavItem {
  id: string
  label: string
}

/**
 * Devuelve el id de la sección que se está leyendo: la última cuyo borde
 * superior ya ha cruzado la línea de lectura (`offset`, en fracción del alto de
 * la ventana). Por encima de la primera sección gana la primera, y al tocar el
 * final de la página gana la última, aunque sea demasiado corta para llegar a
 * la línea.
 */
export function useScrollSpy(ids: string[], offset = 0.35): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  const key = ids.join('|')

  useEffect(() => {
    let frame = 0
    const calcular = () => {
      frame = 0
      const linea = window.innerHeight * offset
      const alFinal =
        window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      let actual = ids[0] ?? null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= linea) actual = id
      }
      if (alFinal && ids.length) actual = ids[ids.length - 1]
      setActive(actual)
    }
    const programar = () => {
      if (!frame) frame = requestAnimationFrame(calcular)
    }
    calcular()
    window.addEventListener('scroll', programar, { passive: true })
    window.addEventListener('resize', programar)
    return () => {
      window.removeEventListener('scroll', programar)
      window.removeEventListener('resize', programar)
      if (frame) cancelAnimationFrame(frame)
    }
    // `key` resume `ids`: un array nuevo con los mismos ids no reinicia la escucha.
  }, [key, offset])

  return active
}

interface SectionNavProps {
  items: SectionNavItem[]
  ariaLabel?: string
  className?: string
}

/**
 * Sub-navegación por anclas, fija bajo la navbar, que resalta la sección que se
 * está leyendo. Las secciones destino necesitan `scroll-mt-16` (que se suma al `scroll-padding-top` global) para
 * no quedar tapadas por la navbar más esta barra.
 */
const SectionNav: React.FC<SectionNavProps> = ({ items, ariaLabel = 'Secciones de la página', className }) => {
  const active = useScrollSpy(items.map((i) => i.id))
  const reduced = usePrefersReducedMotion()
  const trackRef = useRef<HTMLDivElement>(null)

  // En móvil la pista se desplaza en horizontal: mantener visible el activo.
  useEffect(() => {
    const track = trackRef.current
    if (!track || !active) return
    const link = track.querySelector<HTMLElement>(`[data-section="${active}"]`)
    if (!link) return
    const izquierda = link.offsetLeft - track.clientWidth / 2 + link.clientWidth / 2
    track.scrollTo({ left: Math.max(0, izquierda), behavior: reduced ? 'auto' : 'smooth' })
  }, [active, reduced])

  const irA = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const destino = document.getElementById(id)
    if (!destino) return
    event.preventDefault()
    destino.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    // Actualiza el hash sin pasar por el router (no hay navegación real).
    window.history.replaceState(window.history.state, '', `#${id}`)
  }

  return (
    <nav aria-label={ariaLabel} className={cn('sticky top-[4.5rem] z-20 -mx-1 mb-8 sm:top-[4.75rem]', className)}>
      <div
        ref={trackRef}
        className="scrollbar-none flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl bg-surface/85 p-1 shadow-raised ring-1 ring-line/70 backdrop-blur-md supports-[backdrop-filter]:bg-surface/70"
      >
        {items.map((item) => {
          const isActive = item.id === active
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              data-section={item.id}
              aria-current={isActive ? 'location' : undefined}
              onClick={(e) => irA(e, item.id)}
              className={cn(
                'inline-flex min-h-[40px] items-center whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold transition-[color,background-color,box-shadow] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                isActive
                  ? 'bg-primary-600 text-white shadow-sm dark:bg-primary-500'
                  : 'text-content-muted hover:bg-surface-muted hover:text-content'
              )}
            >
              {item.label}
            </a>
          )
        })}
      </div>
    </nav>
  )
}

export default SectionNav
