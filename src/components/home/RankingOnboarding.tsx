import React, { Suspense, lazy, useRef, useState } from 'react'
import { ArrowRight, Calculator, ChevronDown, Layers3, MapPin, PlayCircle, Timer, Trophy } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { gsap, useGSAP, REDUCED_MOTION_QUERY } from '@/lib/motion'
import PointsCurveTable from '@/components/about/PointsCurveTable'
import RankingOnboardingStep from '@/components/home/RankingOnboardingStep'
import WhenVisible from '@/components/ui/WhenVisible'
/*
 * Estas dos escenas arrastran recharts (~109 kB gzip) y viven muy por debajo del
 * pliegue, así que la home no debería pagarlas en la carga inicial.
 */
const TournamentFlowScene = lazy(() =>
  import('@/components/home/RankingOnboardingVisuals').then((m) => ({
    default: m.TournamentFlowScene,
  }))
)
const PositionCurveScene = lazy(() =>
  import('@/components/home/RankingOnboardingVisuals').then((m) => ({
    default: m.PositionCurveScene,
  }))
)

/** Reserva el alto de la escena para que no salte el layout al llegar el chunk. */
const EscenaCargando = () => (
  <div
    className="h-64 animate-pulse rounded-2xl bg-surface-muted"
    role="status"
    aria-busy="true"
    aria-label="Cargando ilustración"
  />
)
import TemporalWeightChart from '@/components/home/TemporalWeightChart'
import RegionalCoeffExplainer from '@/components/home/RegionalCoeffExplainer'
import { getPointsForPosition, nationalCurvePoints, regionalCurvePoints } from '@/utils/tournamentUtils'

const CE2_EXAMPLE_CE1_TEAMS = 12

const PREVIEW_POSITIONS = [1, 2, 3, 8, 9, 16]

const SURFACES = [
  {
    name: 'Playa',
    categories: ['Mixto', 'Open', 'Women'],
    dotColor: 'bg-playa',
    badgeColor: 'bg-playa-subtle text-playa',
  },
  {
    name: 'Césped',
    categories: ['Mixto', 'Open', 'Women'],
    dotColor: 'bg-cesped',
    badgeColor: 'bg-cesped-subtle text-cesped',
  },
]

const COMBINATIONS = [
  { title: 'Global', description: 'Suma de las 6 modalidades' },
  { title: 'Playa', description: 'Mixto + Open + Women en playa' },
  { title: 'Césped', description: 'Mixto + Open + Women en césped' },
  { title: 'Mixto', description: 'Playa mixto + césped mixto' },
  { title: 'Women', description: 'Playa women + césped women' },
  { title: 'Open', description: 'Playa open + césped open' },
]

const RankingOnboarding: React.FC = () => {
  const [pointsTablesExpanded, setPointsTablesExpanded] = useState(false)
  const timelineRef = useRef<HTMLDivElement>(null)

  // La línea del recorrido se "dibuja" a medida que se avanza por los pasos.
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`not ${REDUCED_MOTION_QUERY}`, () => {
        gsap.fromTo(
          '[data-timeline-progress]',
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: { trigger: timelineRef.current, start: 'top 70%', end: 'bottom 70%', scrub: 0.6 },
          }
        )
      })
      return () => mm.revert()
    },
    { scope: timelineRef }
  )

  return (
    <section aria-labelledby="onboarding-title" className="relative">
      <div className="mb-10 grid gap-8 lg:mb-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14">
        <div data-reveal>
          <p className="eyebrow mb-3 text-accent-600 dark:text-accent-400">Onboarding del ranking</p>
          <h2 id="onboarding-title" className="font-display text-display-sm font-bold text-content">
            ¿Cómo funciona el ranking?
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-8 text-content-muted">
            Un recorrido rápido para entender cómo se reparten los puntos, cómo se ponderan las temporadas y cómo se
            construye el ranking final.
          </p>
          <ol className="mt-6 hidden flex-wrap gap-2 text-sm text-content-muted lg:flex">
            {['Campeonatos', 'Puntos', 'Peso temporal', 'Coeficiente', 'Combinados'].map((label, i) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-line/70 bg-surface px-3 py-1.5"
              >
                <span className="num font-display text-xs font-bold text-link">{i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        </div>

        <div data-reveal="scale">
          <div className="overflow-hidden rounded-card border border-line/70 bg-surface shadow-lifted">
            <div className="relative aspect-video w-full bg-slate-900">
              <iframe
                className="absolute inset-0 h-full w-full"
                src="https://www.youtube-nocookie.com/embed/eagu5JHvdSQ"
                title="Recorrido por la web del ranking FEDV y sus funcionalidades"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-content-muted">
            <PlayCircle className="h-4 w-4 text-content-subtle" aria-hidden />
            Vídeo de sobrevuelo de la web: un vistazo a todas sus funcionalidades.
          </p>
        </div>
      </div>

      <div ref={timelineRef} className="relative">
        <div className="absolute bottom-6 left-[19px] top-6 hidden w-px bg-line sm:block" aria-hidden>
          <div
            data-timeline-progress
            className="h-full w-full origin-top bg-gradient-to-b from-primary-500 via-primary-400 to-accent-500"
          />
        </div>

        <div className="space-y-6 sm:space-y-8">
          <RankingOnboardingStep step={1} title="Participación en campeonatos" icon={<Trophy className="h-5 w-5" />}>
            <p className="mb-5 text-lg text-content-muted">
              Los equipos suman puntos según su posición en campeonatos oficiales FEDV: Campeonatos de España (CE1 y
              CE2) y campeonatos regionales. Cada modalidad tiene su ranking independiente y los puntos de todos los
              campeonatos de la temporada se acumulan.
            </p>

            <div className="mb-6">
              <WhenVisible placeholder={<EscenaCargando />}>
                <Suspense fallback={<EscenaCargando />}>
                  <TournamentFlowScene />
                </Suspense>
              </WhenVisible>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {SURFACES.map((surface) => (
                <div key={surface.name} className="rounded-2xl border border-line/70 bg-surface-muted/50 p-4">
                  <h4 className="mb-3 text-lg font-semibold text-content">{surface.name}</h4>
                  <div className="space-y-2">
                    {surface.categories.map((category) => (
                      <div
                        key={category}
                        className="flex items-center justify-between rounded-xl bg-surface p-3 ring-1 ring-inset ring-line/50"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${surface.dotColor}`} aria-hidden />
                          <span className="text-content-muted">{category}</span>
                        </div>
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${surface.badgeColor}`}>
                          {category.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-line/70 bg-surface-muted/60 p-4 text-sm text-content-muted">
              <strong className="text-content">6 modalidades independientes:</strong> playa mixto, playa open, playa
              women, césped mixto, césped open y césped women.
            </div>
          </RankingOnboardingStep>

          <RankingOnboardingStep step={2} title="Puntos por posición" icon={<Calculator className="h-5 w-5" />}>
            <p className="mb-4 text-lg text-content-muted">
              La escala usa una curva por tramos: desde el 1.º hasta el 8.º puesto los puntos caen un 15% por posición,
              y a partir del 9.º la caída se suaviza al 10%.
            </p>
            <p className="mb-5 text-sm text-content-muted">
              En nacionales la base del campeón es 1000 puntos. En regionales la base es 100, y luego se aplica el
              coeficiente regional.
            </p>

            <div className="mb-6">
              <WhenVisible placeholder={<EscenaCargando />}>
                <Suspense fallback={<EscenaCargando />}>
                  <PositionCurveScene />
                </Suspense>
              </WhenVisible>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-2">
              <PointsCurveTable
                title="Campeonatos de España"
                description="Puntos de la curva nacional, empezando en 1000 para el campeón."
                getPoints={nationalCurvePoints}
                expanded={pointsTablesExpanded}
                previewPositions={PREVIEW_POSITIONS}
                maxExpandedPositions={32}
              />
              <PointsCurveTable
                title="Campeonatos regionales"
                description="Puntos base de la curva regional, empezando en 100 para el campeón."
                getPoints={regionalCurvePoints}
                expanded={pointsTablesExpanded}
                previewPositions={PREVIEW_POSITIONS}
                maxExpandedPositions={32}
              />
            </div>

            <div className="mb-6 flex justify-center">
              <button
                type="button"
                onClick={() => setPointsTablesExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[44px] touch-manipulation rounded-full border border-brand-strong/30 bg-surface px-4 py-2 text-sm font-medium text-link transition-colors hover:border-primary-300 hover:text-brand-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                aria-expanded={pointsTablesExpanded}
              >
                {pointsTablesExpanded ? 'Ver menos' : 'Ver tabla completa'}
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-300 ${pointsTablesExpanded ? 'rotate-180' : ''}`}
                  aria-hidden
                />
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-line/70 bg-surface-muted/60 p-5">
              <h4 className="text-lg font-semibold text-content">¿Y la 2ª división?</h4>
              <p className="text-sm text-content-muted">
                La 2ª división continúa la curva nacional justo después del último equipo de 1ª. Con{' '}
                {CE2_EXAMPLE_CE1_TEAMS} equipos en 1ª, el campeón de 2ª recibe{' '}
                {getPointsForPosition(1, 'CE2', CE2_EXAMPLE_CE1_TEAMS)} puntos (puesto {CE2_EXAMPLE_CE1_TEAMS + 1} de la
                curva).
              </p>
              <p className="text-sm text-content-muted">
                En regionales, los puntos finales se calculan así:{' '}
                <strong>puntos finales = puntos base × coeficiente regional</strong>.
              </p>
            </div>
          </RankingOnboardingStep>

          <RankingOnboardingStep step={3} title="Peso temporal" icon={<Timer className="h-5 w-5" />}>
            <p className="mb-5 text-lg text-content-muted">
              El ranking actual prioriza el rendimiento reciente: cada temporada mantiene peso, pero disminuye según su
              antigüedad.
            </p>
            <TemporalWeightChart />
          </RankingOnboardingStep>

          <RankingOnboardingStep step={4} title="Coeficiente regional" icon={<MapPin className="h-5 w-5" />}>
            <RegionalCoeffExplainer />
          </RankingOnboardingStep>

          <RankingOnboardingStep step={5} title="Rankings combinados" icon={<Layers3 className="h-5 w-5" />}>
            <p className="mb-5 text-lg text-content-muted">
              A partir de las seis modalidades se construyen rankings agrupados por superficie, categoría y un ranking
              global de equipos.
            </p>

            <div className="mb-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {COMBINATIONS.map((combination) => (
                <div
                  key={combination.title}
                  className="border-b border-line/80 pb-4 last:border-b-0 sm:border-b sm:pb-4"
                >
                  <p className="text-base font-semibold text-content">{combination.title}</p>
                  <p className="mt-1 text-sm leading-6 text-content-muted">{combination.description}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-brand-strong/20 bg-brand-subtle/70 px-4 py-3 text-sm leading-6 text-content-muted">
              Durante la temporada, el ranking global se actualiza por subtemporadas para reflejar qué modalidades ya se
              han disputado, sin esperar al cierre completo del año.
            </div>
          </RankingOnboardingStep>
        </div>
      </div>

      <div className="mt-10 flex justify-center sm:pl-14">
        <ButtonLink to="/como-funciona" variant="primary" size="lg" iconRight={ArrowRight}>
          Ver guía completa del ranking
        </ButtonLink>
      </div>
    </section>
  )
}

export default RankingOnboarding
