import React, { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import PageHeroShell from '@/components/layout/PageHeroShell'
import { formatSeason } from '@/utils/format'

interface RankingPageHeaderProps {
  title?: string
  season?: string
  isLoadingSeason?: boolean
  actions?: ReactNode
}

/** Estilo del H1: «Ranking» (y «combinado») en blanco; modalidad o FEDV en acento. */
const renderHeroTitle = (title: string) => {
  if (title.includes('FEDV')) {
    const [before, ...after] = title.split('FEDV')
    return (
      <>
        {before}
        <span className="text-accent-400">FEDV</span>
        {after.join('FEDV')}
      </>
    )
  }

  const combinedMatch = title.match(/^(Ranking combinado)\s+(.+)$/i)
  if (combinedMatch) {
    return (
      <>
        {combinedMatch[1]} <span className="text-accent-400">{combinedMatch[2]}</span>
      </>
    )
  }

  const match = title.match(/^(Ranking)\s+(.+)$/)
  if (match) {
    return (
      <>
        {match[1]} <span className="text-accent-400">{match[2]}</span>
      </>
    )
  }

  return title
}

const RankingPageHeader: React.FC<RankingPageHeaderProps> = ({
  title = 'Ranking FEDV',
  season,
  isLoadingSeason,
  actions,
}) => {
  return (
    <PageHeroShell className="mb-0 sm:mb-0" innerClassName="pb-24 sm:pb-28">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow mb-3 flex items-center gap-2 text-accent-300" data-hero-item>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-400 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-400" />
            </span>
            {season && !isLoadingSeason ? `Temporada ${formatSeason(season)}` : 'Clasificación oficial'}
          </p>
          <h1 className="font-display text-display-md font-bold text-white" data-hero-item>
            {renderHeroTitle(title)}
          </h1>
          <p
            className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-slate-300 md:text-[1.0625rem]"
            data-hero-item
          >
            Clasificación oficial de equipos de ultimate frisbee en España.{' '}
            <Link
              to="/como-funciona"
              className="group inline-flex items-center gap-1 font-medium text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-accent-400"
            >
              Cómo se calculan los puntos
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </p>
        </div>
        {actions && (
          <div className="flex shrink-0 items-center gap-2 self-start sm:self-end" data-hero-item>
            {actions}
          </div>
        )}
      </div>
    </PageHeroShell>
  )
}

export default RankingPageHeader
