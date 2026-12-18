import React, { useRef } from 'react'
import { formatPoints } from '@/utils/rankingCalculations'
import { gsap, useGSAP, prefersReducedMotion } from '@/lib/motion'

interface AnimatedPointsProps {
  value: number
  decimals?: number
  /** Duración en milisegundos (se mantiene la API anterior). */
  duration?: number
  className?: string
}

/**
 * Contador de puntos. Escribe directamente en el nodo con GSAP en lugar de
 * pasar por el estado de React: cero re-renders durante la animación.
 */
const AnimatedPoints: React.FC<AnimatedPointsProps> = ({
  value,
  decimals = 1,
  duration = 1600,
  className,
}) => {
  const ref = useRef<HTMLParagraphElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el) return
      const target = value > 0 ? value : 0
      if (prefersReducedMotion() || target === 0) {
        el.textContent = formatPoints(target, decimals)
        return
      }
      const counter = { v: 0 }
      gsap.to(counter, {
        v: target,
        duration: duration / 1000,
        ease: 'expo.out',
        onUpdate: () => {
          el.textContent = formatPoints(counter.v, decimals)
        },
      })
    },
    { dependencies: [value, decimals, duration], revertOnUpdate: true }
  )

  return (
    <p className={className} aria-label={formatPoints(value > 0 ? value : 0, decimals)}>
      {formatPoints(value > 0 ? value : 0, decimals)}
    </p>
  )
}

export default AnimatedPoints
