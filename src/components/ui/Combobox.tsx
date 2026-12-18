import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface ComboboxOption {
  value: string
  label: string
  /** Texto secundario (ciudad, región…). */
  hint?: string
}

interface ComboboxProps {
  options: ComboboxOption[]
  value: string | null
  onChange: (value: string | null) => void
  placeholder?: string
  label: string
  /** Muestra la etiqueta visualmente (si no, solo para lectores de pantalla). */
  showLabel?: boolean
  emptyText?: string
  className?: string
}

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Selector con búsqueda (patrón combobox de ARIA) para listas largas como los equipos. */
const Combobox: React.FC<ComboboxProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Buscar…',
  label,
  showLabel = false,
  emptyText = 'Sin resultados',
  className,
}) => {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const selected = options.find((o) => o.value === value) || null
  const filtered = useMemo(() => {
    const q = normalize(query.trim())
    if (!q) return options
    return options.filter((o) => normalize(`${o.label} ${o.hint ?? ''}`).includes(q))
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (opt: ComboboxOption) => {
    onChange(opt.value)
    setQuery('')
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && filtered[active]) {
      e.preventDefault()
      choose(filtered[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <label htmlFor={`${id}-input`} className={showLabel ? 'mb-1.5 block text-sm font-medium text-content-muted' : 'sr-only'}>
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle" aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          className="input-field pl-10 pr-16"
          placeholder={selected ? selected.label : placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {selected && (
            <button
              type="button"
              onClick={() => {
                onChange(null)
                setQuery('')
                inputRef.current?.focus()
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-content-subtle hover:bg-surface-muted hover:text-content"
              aria-label={`Quitar ${selected.label}`}
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <ChevronsUpDown className="mr-1.5 h-4 w-4 text-content-subtle" aria-hidden="true" />
        </div>
      </div>
      {selected && !query && (
        <p className="sr-only" aria-live="polite">
          Seleccionado: {selected.label}
        </p>
      )}
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto overscroll-contain rounded-2xl border border-line/70 bg-surface p-1.5 shadow-overlay"
        >
          {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-content-subtle">{emptyText}</li>}
          {filtered.map((opt, i) => {
            const isSel = opt.value === value
            return (
              <li
                key={opt.value}
                id={`${id}-opt-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSel}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(opt)}
                onMouseMove={() => setActive(i)}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm',
                  i === active ? 'bg-surface-muted text-content' : 'text-content-muted'
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium text-content">{opt.label}</span>
                  {opt.hint && <span className="block truncate text-xs text-content-subtle">{opt.hint}</span>}
                </span>
                {isSel && <Check className="h-4 w-4 shrink-0 text-primary-500" aria-hidden="true" />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default Combobox
