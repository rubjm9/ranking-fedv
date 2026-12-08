import React from 'react'
import { cn } from '@/utils/cn'

interface SectionHeaderProps {
  title: React.ReactNode
  eyebrow?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  id?: string
  className?: string
  as?: 'h2' | 'h3'
}

/**
 * Encabezado de sección de página. Siempre alineado a la izquierda, con el
 * enlace de acción («Ver todo») al otro extremo: una sola gramática en todo el sitio.
 */
const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  eyebrow,
  description,
  action,
  id,
  className,
  as: H = 'h2',
}) => (
  <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-8', className)} data-reveal>
    <div className="min-w-0 max-w-2xl">
      {eyebrow && <p className="eyebrow mb-2 text-accent-600 dark:text-accent-400">{eyebrow}</p>}
      <H id={id} className="font-display text-display-sm font-bold text-content">
        {title}
      </H>
      {description && <p className="mt-2 text-base text-content-muted">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
)

export default SectionHeader
