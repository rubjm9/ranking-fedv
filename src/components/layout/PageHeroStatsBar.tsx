import React, { ReactNode } from 'react'
import { LucideIcon } from 'lucide-react'
import { formatInteger, formatPoints } from '@/utils/rankingCalculations'
import CountUp from '@/components/ui/CountUp'

export interface HeroStatItem {
  icon: LucideIcon
  label: string
  value: ReactNode
  /** Si es true, no aplica formato numérico (p. ej. años: 2025, no 2.025). */
  raw?: boolean
}

interface PageHeroStatsBarProps {
  items: HeroStatItem[]
  isLoading?: boolean
  className?: string
}

/** Formatea números para la barra de stats (millares con punto, decimales con coma). */
export const formatStatDisplayValue = (value: ReactNode): ReactNode => {
  if (typeof value === 'number') {
    const hasDecimals = Math.abs(value % 1) > 1e-9
    return hasDecimals ? formatPoints(value, 1) : formatInteger(value)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^-?\d+$/.test(trimmed)) return formatInteger(Number(trimmed))
    if (/^-?\d+\.\d+$/.test(trimmed)) return formatPoints(Number(trimmed), 1)
  }
  return value
}

const PageHeroStatsBar: React.FC<PageHeroStatsBarProps> = ({
  items,
  isLoading = false,
  className = '',
}) => {
  return (
    <div
      className={`hero-stats-bar ${className}`.trim()}
      role="list"
      aria-label="Estadísticas"
    >
      {items.map((item) => {
        const Icon = item.icon
        return (
          <div key={item.label} role="listitem" className="hero-stats-bar__item">
            <div className="hero-stats-bar__icon-wrap">
              <Icon className="hero-stats-bar__icon" strokeWidth={2} />
              <span className="hero-stats-bar__label">{item.label}</span>
            </div>
            <div className="min-w-0">
              {isLoading ? (
                <div className="hero-stats-bar__skeleton-value" />
              ) : (
                <>
                  <p className="hero-stats-bar__value">
                    {!item.raw && typeof item.value === 'number' && Number.isFinite(item.value) ? (
                      <CountUp
                        value={item.value}
                        format={(n) => {
                          const v = item.value as number
                          const decimals = Math.abs(v % 1) > 1e-9
                          return String(formatStatDisplayValue(decimals ? Math.round(n * 10) / 10 : Math.round(n)))
                        }}
                      />
                    ) : item.raw ? (
                      item.value
                    ) : (
                      formatStatDisplayValue(item.value)
                    )}
                  </p>
                </>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default PageHeroStatsBar
