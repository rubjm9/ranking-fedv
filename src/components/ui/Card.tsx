import React from 'react'
import { cn } from '@/utils/cn'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Sin padding interno: para tablas y listas que llegan al borde. */
  flush?: boolean
  as?: 'div' | 'section' | 'article'
}

export const Card: React.FC<CardProps> = ({ flush, as: Tag = 'div', className, ...rest }) => (
  <Tag className={cn('card', flush && 'overflow-hidden p-0', className)} {...rest} />
)

interface CardHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
  className?: string
  /** Nivel del encabezado para mantener la jerarquía del documento. */
  as?: 'h2' | 'h3'
}

export const CardHeader: React.FC<CardHeaderProps> = ({
  title,
  description,
  icon: Icon,
  action,
  className,
  as: H = 'h2',
}) => (
  <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
    <div className="flex min-w-0 items-start gap-3">
      {Icon && (
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-subtle text-brand-strong">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      )}
      <div className="min-w-0">
        <H className="font-display text-lg font-semibold leading-tight tracking-tight text-content">{title}</H>
        {description && <p className="mt-1 text-sm text-content-muted">{description}</p>}
      </div>
    </div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </div>
)

export default Card
