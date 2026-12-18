import React from 'react'
import { RefreshCw, WifiOff } from 'lucide-react'
import { cn } from '@/utils/cn'
import Button from './Button'

interface ErrorStateProps {
  title?: string
  description?: string
  /** Normalmente `refetch` de react-query: reintenta sin recargar la página. */
  onRetry?: () => void
  retrying?: boolean
  className?: string
  compact?: boolean
}

/** Estado de error único para la parte pública. */
const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'No hemos podido cargar los datos',
  description = 'Puede ser un problema puntual de conexión. Inténtalo de nuevo en unos segundos.',
  onRetry,
  retrying,
  className,
  compact,
}) => (
  <div
    role="alert"
    className={cn(
      'flex flex-col items-center justify-center text-center',
      compact ? 'gap-3 px-4 py-8' : 'gap-4 px-4 py-14',
      className
    )}
  >
    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-subtle text-danger">
      <WifiOff className="h-5 w-5" aria-hidden="true" />
    </span>
    <div className="max-w-sm">
      <h3 className="font-display text-lg font-semibold text-content">{title}</h3>
      <p className="mt-1 text-sm text-content-muted">{description}</p>
    </div>
    {onRetry && (
      <Button variant="outline" size="sm" icon={RefreshCw} onClick={onRetry} disabled={retrying}>
        {retrying ? 'Reintentando…' : 'Reintentar'}
      </Button>
    )}
  </div>
)

export default ErrorState
