import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/contexts/SimpleAuthContext'
import { Menu, X, Trophy, UsersRound, MapPin, Calendar, Settings, Home, ChevronDown, Info, Disc3 } from 'lucide-react'
import RankingMegaMenu from './RankingMegaMenu'
import BrandMark from './BrandMark'
import { IconBeach, IconGrass } from '@/components/ui/SurfaceIcons'
import { CATEGORY_AXIS_LABEL, RANKING_COMBINED, RANKING_GLOBAL, RANKING_MAIN, rankingPath } from '@/constants/rankingNav'
import RegionsMenu from './RegionsMenu'
import ThemeToggle from './ThemeToggle'
import { buildRegionPublicSlugById, getRegionPublicUrl, regionsService } from '@/services/apiService'
import { useNavOverHero } from '@/hooks/useNavOverHero'
import { useInertBackground } from '@/hooks/useInertBackground'


const Navbar: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [rankingMenuOpen, setRankingMenuOpen] = useState(false)
  const [regionsMenuOpen, setRegionsMenuOpen] = useState(false)
  const [rankingAccordionOpen, setRankingAccordionOpen] = useState(false)
  const [regionsAccordionOpen, setRegionsAccordionOpen] = useState(false)
  const { isAuthenticated, logout } = useAuth()
  const location = useLocation()
  const rankingMenuRef = useRef<HTMLDivElement>(null)
  const regionsMenuRef = useRef<HTMLDivElement>(null)
  const menuToggleRef = useRef<HTMLButtonElement>(null)

  const { data: regionsData } = useQuery({
    queryKey: ['regions'],
    queryFn: () => regionsService.getAll(),
  })

  const regionSlugById = useMemo(
    () => buildRegionPublicSlugById(regionsData?.data || []),
    [regionsData?.data]
  )

  const sortedRegions = useMemo(
    () => [...(regionsData?.data || [])].sort((a, b) => a.name.localeCompare(b.name)),
    [regionsData?.data]
  )

  const navigationBeforeRegions = [
    { name: 'Equipos', href: '/equipos', icon: UsersRound },
  ]

  const navigationAfterRegions = [
    { name: 'Campeonatos', href: '/campeonatos', icon: Calendar },
    { name: 'Disc golf', href: '/disc-golf', icon: Disc3 },
    { name: 'Cómo funciona', href: '/como-funciona', icon: Info },
  ]

  /*
   * Destinos que ya ofrece la barra inferior en móvil (ver BottomNav.tsx): no se
   * repiten en el panel. Los acordeones de Ranking y Regiones sí se mantienen,
   * porque dan acceso a modalidades y regiones concretas que la barra no cubre.
   */
  const bottomNavHrefs = ['/equipos', '/campeonatos']
  const notInBottomNav = (item: { href: string }) => !bottomNavHrefs.includes(item.href)

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/'
    return location.pathname === href || location.pathname.startsWith(`${href}/`)
  }

  const getNavLinkClass = (href: string, mobile = false) => {
    const active = isActive(href)
    if (mobile) {
      return `nav-link nav-link--mobile text-base w-full${active ? ' nav-link--mobile-active' : ''}`
    }
    return `nav-link${active ? ' nav-link--active' : ''}`
  }

  const isOverHero = useNavOverHero(location.pathname)
  // Con el menú abierto, el fondo deja de ser tabulable y de anunciarse.
  useInertBackground(isMenuOpen)
  const isRankingActive = location.pathname.startsWith('/ranking')
  const isRegionsActive = location.pathname === '/regiones' || location.pathname.startsWith('/regiones/')

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (rankingMenuRef.current && !rankingMenuRef.current.contains(e.target as Node)) {
        setRankingMenuOpen(false)
      }
      if (regionsMenuRef.current && !regionsMenuRef.current.contains(e.target as Node)) {
        setRegionsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    setRankingMenuOpen(false)
    setRegionsMenuOpen(false)
    setIsMenuOpen(false)
    setRankingAccordionOpen(false)
    setRegionsAccordionOpen(false)
  }, [location.pathname])

  // Menú móvil: bloquea el scroll del fondo y permite cerrar con Escape.
  useEffect(() => {
    if (!isMenuOpen) return

    const { body } = document
    const previousOverflow = body.style.overflow
    body.style.overflow = 'hidden'

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false)
        menuToggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  const closeMobileMenu = () => {
    setIsMenuOpen(false)
    setRankingAccordionOpen(false)
    setRegionsAccordionOpen(false)
  }

  const mobileAccordionClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] touch-manipulation rounded-lg text-base font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 ${
      active
        ? isOverHero
          ? 'bg-white/15 text-white'
          : 'bg-brand-subtle text-brand-strong'
        : isOverHero
          ? 'text-slate-300 hover:text-white hover:bg-white/10'
          : 'text-content-muted hover:text-content hover:bg-surface-muted'
    }`

  const mobileSubLinkClass = `flex items-center px-3 py-2 min-h-[44px] touch-manipulation rounded-lg text-sm transition-colors ${
    isOverHero
      ? 'text-slate-300 hover:text-white hover:bg-white/10'
      : 'text-content-muted hover:text-content hover:bg-surface-muted'
  }`

  const navBarTheme = isOverHero ? ' nav-bar--over-hero' : ''
  
  return (
    <nav className="fixed top-0 inset-x-0 z-50 px-4 sm:px-6 pt-3 pointer-events-none">
      {isMenuOpen && (
        <div
          className="md:hidden fixed inset-0 -z-10 bg-slate-900/40 pointer-events-auto"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}
      <div className={`nav-bar max-w-7xl mx-auto pointer-events-auto${navBarTheme}`}>
        <div className="flex justify-between items-center h-14 px-4 sm:px-5">
          <div className="flex items-center min-w-0">
            <Link
              to="/"
              className="group mr-6 flex min-h-[44px] shrink-0 touch-manipulation items-center lg:mr-8"
              aria-label="Ranking FEDV, inicio"
            >
              <BrandMark tone={isOverHero ? 'light' : 'default'} />
            </Link>

            <div className="hidden md:flex md:items-center md:gap-0.5">
              <Link to="/" className={getNavLinkClass('/')}>
                Inicio
              </Link>

              <div className="relative" ref={rankingMenuRef}>
                <button
                  onClick={() => {
                    setRegionsMenuOpen(false)
                    setRankingMenuOpen((prev) => !prev)
                  }}
                  className={`nav-link${isRankingActive ? ' nav-link--active' : ''}`}
                  aria-expanded={rankingMenuOpen}
                  aria-haspopup="true"
                >
                  Ranking
                  <ChevronDown className={`w-3 h-3 opacity-60 transition-transform duration-200 ${rankingMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {rankingMenuOpen && (
                  <RankingMegaMenu onClose={() => setRankingMenuOpen(false)} />
                )}
              </div>

              {navigationBeforeRegions.map((item) => {
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={getNavLinkClass(item.href)}
                  >
                    {item.name}
                  </Link>
                )
              })}

              <div className="relative" ref={regionsMenuRef}>
                <button
                  onClick={() => {
                    setRankingMenuOpen(false)
                    setRegionsMenuOpen((prev) => !prev)
                  }}
                  className={`nav-link${isRegionsActive ? ' nav-link--active' : ''}`}
                  aria-expanded={regionsMenuOpen}
                  aria-haspopup="true"
                >
                  Regiones
                  <ChevronDown className={`w-3 h-3 opacity-60 transition-transform duration-200 ${regionsMenuOpen ? 'rotate-180' : ''}`} />
                </button>
                {regionsMenuOpen && (
                  <RegionsMenu onClose={() => setRegionsMenuOpen(false)} />
                )}
              </div>

              {navigationAfterRegions.map((item) => {
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={getNavLinkClass(item.href)}
                  >
                    {item.name}
                  </Link>
                )
              })}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle isOverHero={isOverHero} />

            {isAuthenticated && (
              <div className="flex items-center gap-3">
                <Link to="/admin" className="btn-primary text-sm inline-flex items-center gap-1.5">
                  <Settings className="w-4 h-4" />
                  Admin
                </Link>
                <button onClick={logout} className="btn-outline text-sm">
                  Cerrar sesión
                </button>
              </div>
            )}

            <div className="md:hidden">
              <button
                ref={menuToggleRef}
                onClick={() => (isMenuOpen ? closeMobileMenu() : setIsMenuOpen(true))}
                className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] touch-manipulation rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 ${
                  isOverHero
                    ? 'text-slate-200 hover:text-white hover:bg-white/10'
                    : 'text-content-muted hover:text-content hover:bg-surface-muted'
                }`}
                aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={isMenuOpen}
                aria-controls="nav-mobile-panel"
              >
                {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {isMenuOpen && (
          <div className="md:hidden">
            <div
              id="nav-mobile-panel"
              className={`nav-mobile-panel px-3 pt-2 pb-3 space-y-1${isOverHero ? ' nav-mobile-panel--over-hero' : ''}`}
            >
            <Link
              to="/"
              className={getNavLinkClass('/', true)}
              onClick={closeMobileMenu}
            >
              <span className="nav-link__icon">
                <Home className="w-4 h-4" />
              </span>
              Inicio
            </Link>

            <div>
              <button
                onClick={() => setRankingAccordionOpen((prev) => !prev)}
                className={mobileAccordionClass(isRankingActive)}
              >
                <span className="flex items-center gap-2">
                  <Trophy className="w-4 h-4" />
                  Ranking
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${rankingAccordionOpen ? 'rotate-180' : ''}`} />
              </button>
              {rankingAccordionOpen && (
                <div className="mt-1 space-y-3 pb-2 pl-9 pr-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { to: rankingPath(RANKING_GLOBAL.slug), label: RANKING_GLOBAL.label },
                      { to: '/ranking/resumen', label: 'Resumen' },
                    ].map(({ to, label }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={closeMobileMenu}
                        className={`flex min-h-[44px] items-center justify-center rounded-xl text-sm font-semibold ${
                          isOverHero ? 'bg-white/10 text-white' : 'bg-surface-muted text-content'
                        }`}
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                  {RANKING_MAIN.map((group) => (
                    <div key={group.surface}>
                      <p className={`mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${isOverHero ? 'text-slate-400' : 'text-content-subtle'}`}>
                        {group.surface === 'beach' ? (
                          <IconBeach className="h-3.5 w-3.5 text-playa" />
                        ) : (
                          <IconGrass className="h-3.5 w-3.5 text-cesped" />
                        )}
                        {group.label}
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {group.items.map((item) => (
                          <Link
                            key={item.slug}
                            to={rankingPath(item.slug)}
                            onClick={closeMobileMenu}
                            className={`${mobileSubLinkClass} justify-center !px-1 text-center text-[0.8125rem] font-medium`}
                          >
                            {CATEGORY_AXIS_LABEL[item.category]}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div>
                    <p className={`mb-1 text-xs font-semibold uppercase tracking-wider ${isOverHero ? 'text-slate-500' : 'text-content-subtle'}`}>
                      Combinados <span className="font-normal normal-case tracking-normal">· informativo</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {RANKING_COMBINED.map((item) => (
                        <Link
                          key={item.slug}
                          to={rankingPath(item.slug)}
                          onClick={closeMobileMenu}
                          className={`inline-flex min-h-[44px] items-center rounded-full px-3.5 text-[0.8125rem] ring-1 ring-inset ${
                            isOverHero
                              ? 'text-slate-400 ring-white/15 hover:text-white'
                              : 'text-content-subtle ring-line hover:text-content'
                          }`}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {navigationBeforeRegions.filter(notInBottomNav).map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={getNavLinkClass(item.href, true)}
                  onClick={closeMobileMenu}
                >
                  {Icon && (
                    <span className="nav-link__icon">
                      <Icon className="w-4 h-4" />
                    </span>
                  )}
                  {item.name}
                </Link>
              )
            })}

            <div>
              <button
                onClick={() => setRegionsAccordionOpen((prev) => !prev)}
                className={mobileAccordionClass(isRegionsActive)}
              >
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Regiones
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${regionsAccordionOpen ? 'rotate-180' : ''}`} />
              </button>
              {regionsAccordionOpen && (
                <div className="ml-6 mt-1 space-y-0.5">
                  <Link
                    to="/regiones"
                    className={`flex items-center px-3 py-2 min-h-[44px] touch-manipulation rounded-lg text-sm font-medium transition-colors ${
                      isOverHero
                        ? 'text-accent-400 hover:bg-white/10'
                        : 'text-brand-strong hover:bg-surface-muted'
                    }`}
                    onClick={closeMobileMenu}
                  >
                    Ver todas
                  </Link>
                  {sortedRegions.map((region) => (
                    <Link
                      key={region.id}
                      to={getRegionPublicUrl(region, regionSlugById)}
                      className={mobileSubLinkClass}
                      onClick={closeMobileMenu}
                    >
                      {region.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {navigationAfterRegions.filter(notInBottomNav).map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={getNavLinkClass(item.href, true)}
                  onClick={closeMobileMenu}
                >
                  {Icon && (
                    <span className="nav-link__icon">
                      <Icon className="w-4 h-4" />
                    </span>
                  )}
                  {item.name}
                </Link>
              )
            })}

            {isAuthenticated && (
              <div className="border-t border-line pt-2 mt-2">
                <Link
                  to="/admin"
                  className="nav-link nav-link--mobile text-base w-full"
                  onClick={closeMobileMenu}
                >
                  <span className="nav-link__icon">
                    <Settings className="w-4 h-4" />
                  </span>
                  Panel Admin
                </Link>
                <button
                  onClick={() => { logout(); closeMobileMenu() }}
                  className="nav-link nav-link--mobile text-base w-full"
                >
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </nav>
  )
}

export default Navbar
