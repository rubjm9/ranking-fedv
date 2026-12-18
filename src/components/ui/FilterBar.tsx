import React from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Barra de filtros de los listados públicos: un único lugar para buscar,
 * filtrar, ordenar y cambiar de vista, igual en tabla y en tarjetas.
 */
export const FilterBar: React.FC<{ children: React.ReactNode; className?: string; label?: string }> = ({
  children,
  className,
  label = 'Filtros',
}) => (
  <div
    role="search"
    aria-label={label}
    className={cn(
      'mb-4 flex flex-col gap-2 rounded-card border border-line/70 bg-surface p-2 shadow-raised sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap',
      className
    )}
  >
    {children}
  </div>
)

interface SearchFieldProps {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  className?: string
}

/** Campo de búsqueda con icono y botón para vaciarlo. */
export const SearchField: React.FC<SearchFieldProps> = ({ id, value, onChange, placeholder, label, className }) => (
  <div className={cn('relative min-w-0 flex-1', className)}>
    <label htmlFor={id} className="sr-only">
      {label}
    </label>
    <Search
      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle"
      aria-hidden="true"
    />
    <input
      id={id}
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="input-field h-11 border-transparent bg-surface-muted/70 pl-10 pr-10 text-base shadow-none hover:bg-surface-muted focus:bg-surface sm:text-sm [&::-webkit-search-cancel-button]:hidden"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label={`Vaciar ${label.toLowerCase()}`}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-content-subtle transition-colors hover:bg-line/60 hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    )}
  </div>
)

interface FilterSelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
  /** Resalta el control cuando filtra algo. */
  active?: boolean
}

/** Select nativo (accesible en móvil) con el aspecto de la barra. */
export const FilterSelect: React.FC<FilterSelectProps> = ({
  id,
  label,
  value,
  onChange,
  children,
  active,
  className,
  ...rest
}) => (
  <div className={cn('min-w-0', className)}>
    <label htmlFor={id} className="sr-only">
      {label}
    </label>
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        'select-field h-11 w-full border-transparent bg-surface-muted/70 text-base shadow-none hover:bg-surface-muted sm:text-sm',
        active && 'bg-brand-subtle text-brand-strong hover:bg-brand-subtle'
      )}
      {...rest}
    >
      {children}
    </select>
  </div>
)

interface ResultsLineProps {
  count?: number
  singular: string
  plural: string
  onClear?: () => void
  children?: React.ReactNode
}

/** Línea bajo la barra: número de resultados, limpiar filtros y controles extra. */
export const ResultsLine: React.FC<ResultsLineProps> = ({ count, singular, plural, onClear, children }) => (
  <div className="mb-4 flex min-h-[2.75rem] flex-wrap items-center justify-between gap-3">
    <p className="text-sm text-content-muted" aria-live="polite">
      {count !== undefined && (
        <>
          <span className="num font-semibold text-content">{count}</span> {count === 1 ? singular : plural}
        </>
      )}
      {onClear && (
        <>
          <span className="mx-2 text-line-strong" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={onClear}
            className="font-medium text-link underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            Limpiar filtros
          </button>
        </>
      )}
    </p>
    {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
  </div>
)
