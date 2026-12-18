import React, { useId } from 'react'
import { cn } from '@/utils/cn'

/**
 * Marca de la web: un disco en vuelo (círculo con el arco de su trayectoria)
 * en los dos colores de la identidad, seguido del logotipo tipográfico.
 */
export const DiscMark: React.FC<{ className?: string }> = ({ className }) => {
  const id = useId()
  return (
    <svg viewBox="0 0 32 32" className={cn('h-7 w-7', className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <ellipse cx="16" cy="18" rx="13" ry="7.5" fill={`url(#${id}-g)`} />
      <ellipse cx="16" cy="16.6" rx="13" ry="7.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1" />
      <ellipse cx="16" cy="17.2" rx="7" ry="3.6" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" />
      <path d="M3 9.5C9 3.5 22 2.5 30 7" fill="none" stroke="#f97316" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1.5 3" />
    </svg>
  )
}

interface BrandMarkProps {
  tone?: 'default' | 'light'
  className?: string
}

const BrandMark: React.FC<BrandMarkProps> = ({ tone = 'default', className }) => (
  <span className={cn('inline-flex items-center gap-2', className)}>
    <DiscMark className="transition-transform duration-500 ease-out-expo group-hover:-rotate-12 group-hover:scale-110" />
    <span
      className={cn(
        'font-display text-[1.1875rem] font-bold leading-none tracking-tight',
        tone === 'light' ? 'text-white' : 'text-content'
      )}
    >
      Ranking <span className="text-accent-500">FEDV</span>
    </span>
  </span>
)

export default BrandMark
