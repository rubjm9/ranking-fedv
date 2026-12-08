import React, { useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import SkipLink from './SkipLink'
import BottomNav from './BottomNav'
import { useAutoReveal, useGSAP, gsap, ScrollTrigger, REDUCED_MOTION_QUERY } from '@/lib/motion'

const PublicLayout: React.FC = () => {
  const mainRef = useRef<HTMLElement>(null)
  const { pathname } = useLocation()

  // Revelado al hacer scroll de todo lo marcado con `data-reveal`.
  useAutoReveal(mainRef)

  // Transición de entrada entre páginas: breve y sin bloquear la interacción.
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`not ${REDUCED_MOTION_QUERY}`, () => {
        gsap.fromTo(
          mainRef.current,
          { autoAlpha: 0.001 },
          { autoAlpha: 1, duration: 0.35, ease: 'power2.out', clearProps: 'opacity,visibility' }
        )
      })
      // El alto de la página cambia al navegar: recalcula los disparadores.
      const id = window.setTimeout(() => ScrollTrigger.refresh(), 400)
      return () => {
        window.clearTimeout(id)
        mm.revert()
      }
    },
    { dependencies: [pathname], revertOnUpdate: true }
  )

  return (
    <div className="min-h-screen flex flex-col has-bottom-nav">
      <SkipLink />
      <Navbar />
      <main ref={mainRef} id="main-content" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <BottomNav />
    </div>
  )
}

export default PublicLayout
