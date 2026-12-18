import React, { ReactNode, useRef } from 'react'
import { NAV_HERO_ATTR } from '@/hooks/useNavOverHero'
import { useHeroIntro } from '@/lib/motion'
import { cn } from '@/utils/cn'

/**
 * Espacio superior para que el contenido quede bajo la navbar fija.
 * En móvil se ajusta al alto real de la barra (70px) en lugar de 6,5rem.
 */
export const PAGE_HERO_NAV_PADDING = 'pt-[5.75rem] sm:pt-[7.25rem]'

interface PageHeroShellProps {
  children: ReactNode
  className?: string
  innerClassName?: string
}

/**
 * Lienzo oscuro a sangre de las cabeceras: malla índigo/naranja con grano,
 * retícula de puntos y el arco de un disco en vuelo. Coreografía su contenido
 * al montar (`data-hero-item`).
 */
const PageHeroShell: React.FC<PageHeroShellProps> = ({ children, className = '', innerClassName = '' }) => {
  const ref = useRef<HTMLDivElement>(null)
  useHeroIntro(ref)

  return (
    <div
      ref={ref}
      {...{ [NAV_HERO_ATTR]: '' }}
      className={cn(
        'page-header-hero hero-mesh grain relative left-1/2 mb-6 w-screen max-w-[100vw] -translate-x-1/2 overflow-hidden text-white sm:mb-10',
        className
      )}
    >
      <div className="hero-dots absolute inset-0" aria-hidden="true" />
      <div data-hero-glow aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="hero-arc -right-40 -top-56 h-[34rem] w-[34rem] sm:-right-24" />
        <span className="hero-arc -right-20 -top-36 h-[26rem] w-[26rem] border-accent-400/15 sm:-right-4" />
      </div>
      {/* Transición suave hacia el lienzo de la página. */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" aria-hidden="true" />
      <div
        className={cn(
          'relative mx-auto max-w-7xl px-4 pb-8 sm:px-6 sm:pb-14 lg:px-8',
          PAGE_HERO_NAV_PADDING,
          innerClassName
        )}
      >
        {children}
      </div>
    </div>
  )
}

export default PageHeroShell
