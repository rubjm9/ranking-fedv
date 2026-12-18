import React from 'react'
import { ArrowDown, ArrowUp, Minus } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Variación de posición respecto a la temporada anterior. */
const ChangeIndicator: React.FC<{ change: number; className?: string }> = ({ change, className }) => {
  if (!change) {
    return (
      <span className={cn('inline-flex items-center text-content-subtle', className)} aria-label="Sin cambios">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    )
  }
  const up = change > 0
  return (
    <span
      className={cn(
        'num inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold',
        up ? 'bg-success-subtle text-up' : 'bg-danger-subtle text-down',
        className
      )}
      aria-label={up ? `Sube ${change} puestos` : `Baja ${Math.abs(change)} puestos`}
    >
      {up ? <ArrowUp className="h-3 w-3" aria-hidden="true" /> : <ArrowDown className="h-3 w-3" aria-hidden="true" />}
      {Math.abs(change)}
    </span>
  )
}

export default ChangeIndicator
