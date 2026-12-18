import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { gsap, EASE, prefersReducedMotion } from '@/lib/motion'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  /** Pie fijo (p. ej. botón «Aplicar»). */
  footer?: React.ReactNode
}

/**
 * Hoja inferior para móvil: aparece desde el borde del pulgar, se cierra con
 * Escape, tocando fuera o con el botón. Bloquea el scroll del fondo y devuelve
 * el foco al disparador al cerrarse.
 */
const BottomSheet: React.FC<BottomSheetProps> = ({ open, onClose, title, children, footer }) => {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    returnFocus.current = document.activeElement as HTMLElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const panel = panelRef.current
    if (panel && overlayRef.current && !prefersReducedMotion()) {
      gsap.fromTo(overlayRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'power2.out' })
      gsap.fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: EASE.out })
    }
    requestAnimationFrame(() => panel?.querySelector<HTMLElement>('[data-autofocus], button, [href], input')?.focus())

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel) {
        const nodes = panel.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, [tabindex="0"]')
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      returnFocus.current?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div
        ref={overlayRef}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[88dvh] w-full flex-col rounded-t-[1.75rem] border border-line/70 bg-surface shadow-overlay sm:max-w-lg sm:rounded-[1.75rem]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-3 sm:pt-5">
          <h2 id={titleId} className="font-display text-lg font-semibold text-content">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-surface-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line/70 px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export default BottomSheet
