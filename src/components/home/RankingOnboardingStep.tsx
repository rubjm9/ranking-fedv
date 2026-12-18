import React from 'react'
import { cn } from '@/utils/cn'

interface RankingOnboardingStepProps {
  step: number
  title: string
  icon: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * Paso del recorrido "¿Cómo funciona el ranking?". La entrada al hacer scroll
 * la gestiona useAutoReveal (data-reveal), que ya respeta el movimiento reducido.
 */
const RankingOnboardingStep: React.FC<RankingOnboardingStepProps> = ({ step, title, icon, children, className }) => (
  <div data-reveal className={cn('relative sm:pl-14', className)}>
    <div
      className="absolute left-0 top-6 hidden h-10 w-10 items-center justify-center rounded-full bg-surface font-display text-sm font-bold text-link shadow-raised ring-1 ring-line sm:flex"
      aria-hidden="true"
    >
      <span className="num">{String(step).padStart(2, '0')}</span>
    </div>
    <article className="rounded-card border border-line/70 bg-surface p-5 shadow-raised sm:p-7">
      <header className="mb-4 flex items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-link"
          aria-hidden
        >
          {icon}
        </span>
        <div>
          <p className="eyebrow">Paso {step} de 5</p>
          <h3 className="font-display text-xl font-bold tracking-tight text-content sm:text-2xl">{title}</h3>
        </div>
      </header>
      {children}
    </article>
  </div>
)

export default RankingOnboardingStep
