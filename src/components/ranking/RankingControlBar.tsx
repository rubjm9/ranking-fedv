import React, { useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  LayoutGrid,
  LineChart,
  ListOrdered,
  Shield,
  SlidersHorizontal,
  Star,
} from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import BottomSheet from '@/components/ui/BottomSheet'
import Button from '@/components/ui/Button'
import { IconBeach, IconGrass } from '@/components/ui/SurfaceIcons'
import { cn } from '@/utils/cn'
import { formatSeason } from '@/utils/format'
import {
  CATEGORY_AXES,
  CATEGORY_AXIS_LABEL,
  CategoryAxis,
  RANKING_SLUG_MATRIX,
  SURFACE_AXES,
  SURFACE_AXIS_LABEL,
  SurfaceAxis,
  rankingShortLabel,
} from '@/constants/rankingNav'

export type RankingSubView = 'ranking' | 'historical' | 'clubs' | 'analysis' | 'advanced'

const SUB_VIEWS: {
  value: RankingSubView
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { value: 'ranking', label: 'Actual', icon: ListOrdered },
  { value: 'historical', label: 'Histórico', icon: Star },
  { value: 'clubs', label: 'Clubes', icon: Shield },
  { value: 'analysis', label: 'Gráficas', icon: LineChart },
  { value: 'advanced', label: 'Estadísticas', icon: BarChart3 },
]

const SURFACE_ICON: Record<SurfaceAxis, React.ComponentType<{ className?: string }> | undefined> = {
  all: undefined,
  beach: IconBeach,
  grass: IconGrass,
}

interface RankingControlBarProps {
  isSummary: boolean
  surface: SurfaceAxis | null
  category: CategoryAxis | null
  onSelectSlug: (slug: string) => void
  subView: RankingSubView
  onSubViewChange: (v: RankingSubView) => void
  seasonOptions: string[]
  season: string
  onSeasonChange: (s: string) => void
}

/**
 * Un solo panel para las tres decisiones del ranking: qué modalidad
 * (superficie × categoría), qué temporada y qué vista. Sustituye a las
 * pestañas, los chips de «ranking combinado» y las subpestañas apiladas.
 */
const RankingControlBar: React.FC<RankingControlBarProps> = ({
  isSummary,
  surface,
  category,
  onSelectSlug,
  subView,
  onSubViewChange,
  seasonOptions,
  season,
  onSeasonChange,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false)
  const s = surface ?? 'all'
  const c = category ?? 'all'

  const pickSurface = (next: SurfaceAxis) => onSelectSlug(RANKING_SLUG_MATRIX[next][isSummary ? 'all' : c])
  const pickCategory = (next: CategoryAxis) => onSelectSlug(RANKING_SLUG_MATRIX[isSummary ? 'all' : s][next])

  const surfaceOptions = SURFACE_AXES.map((v) => ({
    value: v,
    label: SURFACE_AXIS_LABEL[v],
    icon: SURFACE_ICON[v],
  }))
  const categoryOptions = CATEGORY_AXES.map((v) => ({
    value: v,
    label: CATEGORY_AXIS_LABEL[v],
  }))

  const seasonSelect = (id: string, className?: string) =>
    seasonOptions.length > 0 && (
      <div className={cn('relative', className)}>
        <label htmlFor={id} className="sr-only">
          Temporada
        </label>
        <CalendarDays
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-subtle"
          aria-hidden="true"
        />
        <select
          id={id}
          value={season}
          onChange={(e) => onSeasonChange(e.target.value)}
          className="select-field num min-h-[44px] w-full py-2 pl-9 font-semibold sm:w-auto"
        >
          {seasonOptions.map((opt) => (
            <option key={opt} value={opt}>
              Temporada {formatSeason(opt)}
            </option>
          ))}
        </select>
      </div>
    )

  const viewToggle = (
    <SegmentedControl
      ariaLabel="Vista del ranking"
      value={isSummary ? 'summary' : 'standings'}
      onChange={(v) => onSelectSlug(v === 'summary' ? 'resumen' : RANKING_SLUG_MATRIX[s][c])}
      options={[
        { value: 'summary', label: 'Resumen', icon: LayoutGrid },
        { value: 'standings', label: 'Clasificación', icon: ListOrdered },
      ]}
    />
  )

  const axes = (stacked: boolean) => (
    <div className={cn('flex gap-x-6 gap-y-4', stacked ? 'flex-col' : 'flex-wrap items-end')}>
      <div className="min-w-0">
        <p className="eyebrow mb-2">Superficie</p>
        <SegmentedControl
          ariaLabel="Superficie"
          value={(isSummary ? '' : s) as SurfaceAxis}
          onChange={pickSurface}
          options={surfaceOptions}
          fullWidth={stacked}
        />
      </div>
      <div className="min-w-0">
        <p className="eyebrow mb-2">Categoría</p>
        <SegmentedControl
          ariaLabel="Categoría"
          value={(isSummary ? '' : c) as CategoryAxis}
          onChange={pickCategory}
          options={categoryOptions}
          fullWidth={stacked}
        />
      </div>
    </div>
  )

  return (
    <div className="relative z-20 -mt-16 sm:-mt-20" data-reveal="fade">
      <div className="rounded-[1.5rem] border border-line/70 bg-surface/95 p-3 shadow-lifted backdrop-blur-xl sm:p-5">
        {/* Escritorio y tableta */}
        <div className="hidden md:block">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {viewToggle}
            {!isSummary && seasonSelect('ranking-season-desktop')}
          </div>
          <div className="mt-5 border-t border-line/60 pt-5">{axes(false)}</div>
        </div>

        {/* Móvil: lo esencial a la vista, el resto en una hoja inferior */}
        <div className="space-y-2.5 md:hidden">
          <div className="[&>div]:flex [&>div]:w-full [&_button]:flex-1">{viewToggle}</div>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl bg-surface-muted px-4 text-left ring-1 ring-inset ring-line/70 transition-colors active:bg-line/60"
            aria-haspopup="dialog"
          >
            <span className="min-w-0">
              <span className="eyebrow block">{isSummary ? 'Ver clasificación de' : 'Modalidad y temporada'}</span>
              <span className="block truncate text-sm font-semibold text-content">
                {isSummary ? 'Elige superficie y categoría' : rankingShortLabel(s, c)}
                {!isSummary && season ? (
                  <span className="num font-normal text-content-muted"> · {formatSeason(season)}</span>
                ) : null}
              </span>
            </span>
            <SlidersHorizontal className="h-[18px] w-[18px] shrink-0 text-content-muted" />
          </button>
        </div>
      </div>

      {!isSummary && (
        <div className="mt-4 flex items-center gap-3 sm:mt-5">
          <SegmentedControl
            ariaLabel="Tipo de clasificación"
            value={subView}
            onChange={onSubViewChange}
            options={SUB_VIEWS}
            size="sm"
            className="max-w-full"
          />
        </div>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Elige el ranking"
        footer={
          <Button className="w-full" iconRight={ArrowRight} onClick={() => setSheetOpen(false)}>
            Ver clasificación
          </Button>
        }
      >
        <div className="space-y-5 pt-2">
          {axes(true)}
          {!isSummary && seasonOptions.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Temporada</p>
              {seasonSelect('ranking-season-mobile', 'w-full')}
            </div>
          )}
          <p className="flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-xs leading-relaxed text-content-muted">
            <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 -rotate-90 text-accent-500" />
            «Ambas» suma playa y césped; «Todas» suma Mixto, Open y Women. Ambas + Todas es el ranking general.
          </p>
        </div>
      </BottomSheet>
    </div>
  )
}

export default RankingControlBar
