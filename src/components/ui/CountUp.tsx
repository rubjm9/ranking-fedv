import React, { useRef } from 'react'
import { gsap, useGSAP, ScrollTrigger, prefersReducedMotion } from '@/lib/motion'

interface CountUpProps {
  value: number
  format?: (n: number) => string
  /** Segundos. */
  duration?: number
  className?: string
  as?: 'span' | 'p' | 'div'
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString('es-ES')

/**
 * Cifra que cuenta hasta su valor la primera vez que entra en pantalla.
 * El texto final está en el DOM desde el principio (SEO y lectores de pantalla).
 */
const CountUp: React.FC<CountUpProps> = ({
  value,
  format = defaultFormat,
  duration = 1.4,
  className,
  as: Tag = 'span',
}) => {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || prefersReducedMotion() || !Number.isFinite(value) || value === 0) return
      const counter = { v: 0 }
      el.textContent = format(0)
      ScrollTrigger.create({
        trigger: el,
        start: 'top 95%',
        once: true,
        onEnter: () =>
          gsap.to(counter, {
            v: value,
            duration,
            ease: 'expo.out',
            onUpdate: () => {
              el.textContent = format(counter.v)
            },
            onComplete: () => {
              el.textContent = format(value)
            },
          }),
      })
      return () => {
        el.textContent = format(value)
      }
    },
    { dependencies: [value], revertOnUpdate: true }
  )

  return (
    <Tag ref={ref as never} className={className}>
      {format(value)}
    </Tag>
  )
}

export default CountUp
