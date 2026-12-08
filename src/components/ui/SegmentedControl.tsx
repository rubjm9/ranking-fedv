import React, { useId, useLayoutEffect, useRef } from 'react'
import { cn } from '@/utils/cn'
import { gsap, EASE, prefersReducedMotion } from '@/lib/motion'

export interface SegmentOption<T extends string> {
  value: T
  label: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  /** Texto accesible cuando la etiqueta es solo un icono. */
  ariaLabel?: string
  disabled?: boolean
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  size?: 'sm' | 'md'
  /** Ocupa todo el ancho y reparte los segmentos a partes iguales. */
  fullWidth?: boolean
  /** Variante sobre fondo oscuro (héroes). */
  tone?: 'default' | 'onDark'
  className?: string
}

/**
 * Selector de opciones mutuamente excluyentes con un indicador que se desliza
 * entre segmentos. Navegable con flechas (patrón radiogroup).
 */
function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  tone = 'default',
  className,
}: SegmentedControlProps<T>) {
  const groupId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLSpanElement>(null)
  const firstPaint = useRef(true)

  useLayoutEffect(() => {
    const list = listRef.current
    const thumb = thumbRef.current
    if (!list || !thumb) return
    const place = () => {
      const active = list.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      if (!active) {
        gsap.set(thumb, { autoAlpha: 0 })
        return
      }
      const vars = { x: active.offsetLeft, width: active.offsetWidth, autoAlpha: 1 }
      if (firstPaint.current || prefersReducedMotion()) {
        gsap.set(thumb, vars)
        firstPaint.current = false
      } else {
        gsap.to(thumb, { ...vars, duration: 0.45, ease: EASE.out, overwrite: true })
      }
    }
    place()
    const ro = new ResizeObserver(() => {
      firstPaint.current = true
      place()
    })
    ro.observe(list)
    return () => ro.disconnect()
  }, [value, options.length])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const enabled = options.filter((o) => !o.disabled)
    const idx = enabled.findIndex((o) => o.value === value)
    let next = idx
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % enabled.length
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + enabled.length) % enabled.length
    if (e.key === 'Home') next = 0
    if (e.key === 'End') next = enabled.length - 1
    onChange(enabled[next].value)
    requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLButtonElement>(`[data-value="${enabled[next].value}"]`)?.focus()
    )
  }

  const onDark = tone === 'onDark'

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={cn(
        'relative isolate inline-flex max-w-full items-stretch gap-0.5 overflow-x-auto rounded-[0.875rem] p-1 scrollbar-none',
        onDark ? 'bg-white/[0.07] ring-1 ring-inset ring-white/10' : 'bg-surface-muted ring-1 ring-inset ring-line/70',
        fullWidth && 'flex w-full',
        className
      )}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-1 left-0 top-1 -z-10 rounded-[0.625rem] opacity-0',
          onDark
            ? 'bg-white/15 shadow-inner-line'
            : 'bg-surface shadow-[0_1px_2px_rgb(15_23_42/0.08),0_2px_8px_-2px_rgb(15_23_42/0.08)] ring-1 ring-line/60 dark:bg-surface-raised'
        )}
      />
      {options.map((opt, index) => {
        const active = opt.value === value
        // Sin opción activa, la primera recibe el foco del tabulador.
        const focusable = active || (index === 0 && !options.some((o) => o.value === value))
        const Icon = opt.icon
        return (
          <button
            key={opt.value}
            id={`${groupId}-${opt.value}`}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.ariaLabel}
            data-value={opt.value}
            tabIndex={focusable ? 0 : -1}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative inline-flex shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[0.625rem] font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40',
              size === 'sm' ? 'min-h-[34px] px-3 text-[0.8125rem]' : 'min-h-[40px] px-4 text-sm',
              fullWidth && 'flex-1',
              onDark
                ? active
                  ? 'text-white'
                  : 'text-slate-300 hover:text-white'
                : active
                  ? 'text-content'
                  : 'text-content-muted hover:text-content'
            )}
          >
            {Icon && <Icon className={cn('h-4 w-4 shrink-0', active && !onDark && 'text-accent-500')} />}
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export default SegmentedControl
