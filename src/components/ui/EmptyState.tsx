import React from 'react'
import { Link } from 'react-router-dom'
import { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  actionLink?: {
    label: string
    href: string
  }
  className?: string
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  actionLink,
  className = '',
}) => {
  const isInternal = actionLink?.href.startsWith('/')
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 py-14 text-center', className)}>
      {Icon && (
        <div className="relative mb-5">
          <div className="absolute inset-0 -m-3 rounded-full bg-brand-subtle/70 blur-xl" aria-hidden="true" />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-line/70 bg-surface shadow-raised">
            <Icon className="h-6 w-6 text-primary-500 dark:text-primary-300" />
          </div>
        </div>
      )}
      <h3 className="font-display text-lg font-semibold text-content">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-content-muted">{description}</p>}
      {(action || actionLink) && (
        <div className="mt-6">
          {action && (
            <button type="button" onClick={action.onClick} className="btn-primary">
              {action.label}
            </button>
          )}
          {actionLink &&
            (isInternal ? (
              <Link to={actionLink.href} className="btn-outline">
                {actionLink.label}
              </Link>
            ) : (
              <a href={actionLink.href} className="btn-outline">
                {actionLink.label}
              </a>
            ))}
        </div>
      )}
    </div>
  )
}

export default EmptyState
