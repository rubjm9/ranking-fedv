import React from 'react'
import { Link } from 'react-router-dom'
import { Disc3, Trophy } from 'lucide-react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import { usePageMeta } from '@/hooks/usePageMeta'

const DiscGolfPage: React.FC = () => {
  usePageMeta({ title: 'Disc golf', description: 'Disc golf en España, dentro de la Federación Española de Disco Volador.', robots: 'noindex' })

  return (
    <PageContainer>
      <PageHeader
        title="Disc golf"
        subtitle="Espacio reservado para los clubes y el ranking de la modalidad de disc golf en el Ranking FEDV."
      />

      {/* «Próximamente» con presencia: un disco en órbita en lugar de un
          icono suelto en una tarjeta vacía. */}
      <div className="relative overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(var(--color-brand-subtle))_0%,transparent_65%)]"
          aria-hidden
        />
        <div className="relative flex flex-col items-center justify-center px-6 py-16 text-center sm:py-20">
          <div className="relative mb-8 flex h-28 w-28 items-center justify-center" aria-hidden>
            <span className="absolute inset-0 rounded-full border border-dashed border-primary-400/40 motion-safe:animate-[spin_24s_linear_infinite]" />
            <span className="absolute inset-3 rounded-full border border-primary-400/25" />
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-lifted dark:bg-primary-500">
              <Disc3 className="h-8 w-8" />
            </span>
          </div>
          <p className="eyebrow mb-2 text-accent-600 dark:text-accent-400">En preparación</p>
          <h2 className="mb-3 font-display text-display-sm font-bold text-content">Próximamente</h2>
          <p className="mb-8 max-w-lg text-content-muted">
            Pronto estarán disponibles aquí los resultados de los campeonatos de España de
            disc golf. Mientras tanto, puedes consultar el ranking de Ultimate Frisbee.
          </p>
          <Link
            to="/ranking"
            className="btn-primary inline-flex items-center justify-center gap-2"
          >
            <Trophy className="h-4 w-4" aria-hidden />
            Ver ranking de Ultimate
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}

export default DiscGolfPage
