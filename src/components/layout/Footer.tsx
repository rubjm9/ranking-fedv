import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Mail } from 'lucide-react'
import { useAuth } from '@/contexts/SimpleAuthContext'
import { isAnalyticsConfigured, openCookieNotice } from '@/lib/analytics'
import BrandMark from './BrandMark'

const COLUMNS = [
  {
    title: 'Explora',
    links: [
      { label: 'Inicio', to: '/' },
      { label: 'Ranking', to: '/ranking' },
      { label: 'Equipos', to: '/equipos' },
      { label: 'Campeonatos', to: '/campeonatos' },
      { label: 'Regiones', to: '/regiones' },
    ],
  },
  {
    title: 'Aprende',
    links: [
      { label: 'Cómo funciona', to: '/como-funciona' },
      { label: 'Glosario', to: '/glosario' },
      { label: 'Disc golf', to: '/disc-golf' },
    ],
  },
]

const linkCls =
  'inline-flex min-h-[40px] items-center touch-manipulation text-sm text-slate-300 transition-colors duration-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded'

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear()
  const { isAuthenticated } = useAuth()

  return (
    <footer className="footer-pattern grain text-white">
      {/* Filo superior con los colores de la marca. */}
      <div
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-500/70 to-transparent"
        aria-hidden="true"
      />
      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-14 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          <div className="md:col-span-6 lg:col-span-5">
            <Link to="/" className="group inline-flex" aria-label="Ranking FEDV, inicio">
              <BrandMark tone="light" className="[&>span:last-child]:text-2xl" />
            </Link>
            <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-slate-400">
              Sistema oficial de ranking de Ultimate Frisbee en España, de la Federación Española de Disco Volador (FEDV).
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href="mailto:comitedeportivo@fedv.es"
                aria-label="Enviar correo a comitedeportivo@fedv.es"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm text-slate-200 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <Mail className="h-4 w-4 text-accent-400" />
                comitedeportivo@fedv.es
              </a>
              <a
                href="https://fedv.es"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visitar sitio web de FEDV"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm text-slate-200 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                fedv.es
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
              </a>
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="md:col-span-3 lg:col-span-2 lg:col-start-auto">
              <h3 className="eyebrow mb-3 text-slate-500">{col.title}</h3>
              <ul className="space-y-0.5">
                {col.links.map(({ label, to }) => (
                  <li key={to}>
                    <Link to={to} className={linkCls}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="md:col-span-12 lg:col-span-3">
            <h3 className="eyebrow mb-3 text-slate-500">Contacto</h3>
            <p className="text-sm leading-relaxed text-slate-400">
              ¿Ves un error en un resultado o en el ranking? Escribe al comité deportivo:
            </p>
            <a href="mailto:comitedeportivo@fedv.es" className={`${linkCls} font-medium text-white`}>
              comitedeportivo@fedv.es
            </a>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 md:flex-row md:items-center md:justify-between">
          <p className="text-[0.8125rem] text-slate-500">
            © {currentYear} Federación Española de Disco Volador (FEDV). Todos los derechos reservados.
          </p>
          <div className="flex flex-wrap gap-x-5">
            {[
              { label: 'Privacidad', to: '/privacy' },
              { label: 'Términos', to: '/terms' },
              ...(!isAuthenticated ? [{ label: 'Iniciar sesión', to: '/login' }] : []),
            ].map(({ label, to }) => (
              <Link key={to} to={to} className={`${linkCls} text-[0.8125rem] text-slate-400`}>
                {label}
              </Link>
            ))}
            {isAnalyticsConfigured() && (
              <button type="button" onClick={openCookieNotice} className={`${linkCls} text-[0.8125rem] text-slate-400`}>
                Cookies
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
