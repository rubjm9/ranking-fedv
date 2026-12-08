import React from 'react'
import { LucideIcon } from 'lucide-react'
import TeamLogo from '@/components/ui/TeamLogo'
import Tooltip from '@/components/ui/Tooltip'
import { cn } from '@/utils/cn'

export interface StatsBlockProps {
  title: string
  value: string | number
  subtitle: string
  icon: LucideIcon
  color?: string
  logo?: string | null
  teamName?: string
  tooltip?: string
  useLogoAsBackground?: boolean
}

/** Acento del icono por indicador; se mantiene la prop `color` heredada. */
const TONE: Record<string, string> = {
  blue: 'bg-brand-subtle text-brand-strong',
  yellow: 'bg-gold-subtle text-gold',
  green: 'bg-success-subtle text-up',
  purple: 'bg-brand-subtle text-brand-strong',
  orange: 'bg-accent-50 text-accent-600 dark:bg-accent-950/60 dark:text-accent-300',
  red: 'bg-accent-50 text-accent-600 dark:bg-accent-950/60 dark:text-accent-300',
}

/**
 * Tesela de destacado del ranking (líder, revelación, subida…): etiqueta,
 * equipo protagonista con su escudo y la cifra que lo justifica.
 */
const StatsBlock: React.FC<StatsBlockProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'blue',
  logo,
  teamName,
  tooltip,
}) => {
  const hasTeam = !!teamName && typeof value === 'string' && value !== 'N/A'

  return (
    <div className="group relative flex h-full min-w-[11.5rem] snap-start flex-col rounded-2xl border border-line/70 bg-surface p-4 shadow-raised transition-[box-shadow,border-color] duration-300 hover:border-line-strong hover:shadow-lifted">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-start gap-1 pt-1">
          <h3 className="eyebrow line-clamp-2 leading-snug">{title}</h3>
          {tooltip && <Tooltip content={tooltip} className="-my-3.5 -ml-2" />}
        </span>
        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', TONE[color] || TONE.blue)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-3 flex flex-1 items-end gap-2.5">
        {hasTeam && <TeamLogo name={teamName!} logo={logo || undefined} size="sm" />}
        <div className="min-w-0 flex-1">
          <p className="num line-clamp-2 break-words font-display text-[1.0625rem] font-bold leading-tight tracking-tight text-content">
            {value}
          </p>
          <p className="num mt-0.5 line-clamp-2 break-words text-xs text-content-subtle">{subtitle}</p>
        </div>
      </div>
    </div>
  )
}

export default StatsBlock
