import React, { ReactNode } from 'react'
import PageHeroShell from '@/components/layout/PageHeroShell'
import { cn } from '@/utils/cn'

interface PageHeaderProps {
  title: string
  subtitle?: string
  /** Antetítulo opcional sobre el título (sección, temporada…). */
  eyebrow?: ReactNode
  breadcrumbs?: ReactNode
  breadcrumbActions?: ReactNode
  actions?: ReactNode
  statsBar?: ReactNode
  className?: string
  /** Título y subtítulo centrados (p. ej. Cómo funciona). */
  centered?: boolean
}

const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  eyebrow,
  breadcrumbs,
  breadcrumbActions,
  actions,
  statsBar,
  className = '',
  centered = false,
}) => {
  const innerClassName = statsBar ? 'pb-7 sm:pb-10' : ''

  return (
    <PageHeroShell className={className} innerClassName={innerClassName}>
      {breadcrumbs && (
        <div className="mb-5 flex items-center justify-between gap-4" data-hero-item>
          <div className="min-w-0">{breadcrumbs}</div>
          {breadcrumbActions && <div className="flex-shrink-0">{breadcrumbActions}</div>}
        </div>
      )}
      <div
        className={
          centered
            ? 'flex flex-col items-center text-center'
            : 'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between'
        }
      >
        <div className={cn('min-w-0', centered ? 'max-w-3xl' : 'max-w-3xl')}>
          {eyebrow && (
            <p className="eyebrow mb-3 text-accent-300" data-hero-item>
              {eyebrow}
            </p>
          )}
          <h1
            className="page-header-title font-display text-display-md font-bold tracking-tight text-white"
            data-hero-item
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className={cn(
                'page-header-subtitle mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-slate-300 md:text-[1.0625rem]',
                centered && 'mx-auto'
              )}
              data-hero-item
            >
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex-shrink-0" data-hero-item>
            {actions}
          </div>
        )}
      </div>
      {statsBar && (
        <div className="hero-stats-bar-divider" data-hero-item>
          {statsBar}
        </div>
      )}
    </PageHeroShell>
  )
}

export default PageHeader
