import React from 'react'
import Tooltip from '@/components/ui/Tooltip'

export interface RankingMetaItem {
  label: string
  value: React.ReactNode
  hint?: string
}

/** Línea de métricas de contexto (total, consistencia, actividad) bajo los destacados. */
const RankingMetaStats: React.FC<{ items: RankingMetaItem[] }> = ({ items }) => (
  <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-dashed border-line-strong/70 px-4 py-2.5 text-sm">
    {items.map((it) => (
      <div key={it.label} className="flex items-center gap-1.5">
        <dt className="text-content-subtle">{it.label}</dt>
        <dd className="num font-display font-bold text-content">{it.value}</dd>
        {it.hint && <Tooltip content={it.hint} className="-my-3.5 -ml-2" />}
      </div>
    ))}
  </dl>
)

export default RankingMetaStats
