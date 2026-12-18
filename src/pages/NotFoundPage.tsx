import React from 'react'
import { Link } from 'react-router-dom'
import { Home, ArrowLeft, Trophy, Users, Calendar } from 'lucide-react'
import PageContainer from '@/components/layout/PageContainer'
import { usePageMeta } from '@/hooks/usePageMeta'

const ATAJOS = [
  { to: '/ranking', label: 'Ranking', icon: Trophy },
  { to: '/equipos', label: 'Equipos', icon: Users },
  { to: '/campeonatos', label: 'Campeonatos', icon: Calendar },
]

const NotFoundPage: React.FC = () => {
  usePageMeta({ title: 'Página no encontrada', robots: 'noindex' })

  return (
    <PageContainer className="flex min-h-[70vh] items-center justify-center">
      <div className="relative w-full max-w-xl text-center">
        {/* El 404 como pieza gráfica: cifra hueca enorme con un disco que la
            atraviesa, en lugar de un icono de alerta. */}
        <div className="relative mx-auto mb-8 select-none" aria-hidden>
          <p className="num font-display text-[clamp(6rem,22vw,11rem)] font-bold leading-none tracking-tight text-transparent [-webkit-text-stroke:2px_rgb(var(--color-line-strong))]">
            404
          </p>
          <span className="absolute left-1/2 top-1/2 h-10 w-24 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded-[50%] bg-gradient-to-br from-accent-400 to-accent-600 shadow-lifted ring-4 ring-surface" />
        </div>

        <h1 className="mb-3 font-display text-display-sm font-bold text-content">Página no encontrada</h1>

        <p className="mb-8 text-content-muted">La página que buscas no existe o ha sido movida.</p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/" className="btn-primary inline-flex items-center justify-center gap-2">
            <Home className="h-4 w-4" aria-hidden />
            Ir al inicio
          </Link>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="btn-outline inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Volver atrás
          </button>
        </div>

        <nav aria-label="Secciones principales" className="mt-10 border-t border-line pt-6">
          <ul className="flex flex-wrap justify-center gap-2">
            {ATAJOS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-surface px-4 text-sm font-medium text-content-muted ring-1 ring-inset ring-line transition-colors hover:text-content hover:ring-line-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </PageContainer>
  )
}

export default NotFoundPage
