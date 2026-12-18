/**
 * Punto único de entrada a GSAP: registra los plugins una sola vez y define
 * el vocabulario de movimiento de la marca (curvas y duraciones).
 *
 * Todo el movimiento de la parte pública debe salir de aquí para que se sienta
 * como un único sistema y para que `prefers-reduced-motion` se respete siempre.
 */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export const EASE = {
  /** Salida enérgica y frenada larga: entradas de bloques. */
  out: 'expo.out',
  /** Más suave, para elementos pequeños y cambios de estado. */
  soft: 'power3.out',
  /** Ida y vuelta, para indicadores que se deslizan. */
  inOut: 'power2.inOut',
} as const

export const DURATION = {
  fast: 0.25,
  base: 0.6,
  slow: 0.9,
} as const

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches

export { gsap, ScrollTrigger, useGSAP }
