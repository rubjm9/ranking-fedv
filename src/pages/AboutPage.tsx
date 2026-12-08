import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Trophy, Calculator, MapPin, Award, ChevronDown, ArrowRight, Mail, ExternalLink } from 'lucide-react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import PointsCurveTable from '@/components/about/PointsCurveTable'
import TemporalWeightChart from '@/components/home/TemporalWeightChart'
import RegionalCoeffExplainer from '@/components/home/RegionalCoeffExplainer'
import { nationalCurvePoints, regionalCurvePoints, getPointsForPosition } from '@/utils/tournamentUtils'
import { DEFAULT_TEMPORAL_WEIGHTS, formatCoefficient } from '@/utils/rankingCalculations'
import { usePageMeta } from '@/hooks/usePageMeta'
import JsonLd from '@/components/seo/JsonLd'
import { buildFaqPageSchema } from '@/utils/structuredData'
import { ABOUT_FAQ_ITEMS } from '@/constants/aboutFaq'
import FaqSection from '@/components/about/FaqSection'
import SectionNav from '@/components/ui/SectionNav'
import SectionHeader from '@/components/ui/SectionHeader'

const SECCIONES = [
  { id: 'resumen', label: 'En resumen' },
  { id: 'escala-puntos', label: 'Escala de puntos' },
  { id: 'campeonatos', label: 'Tipos de campeonato' },
  { id: 'coeficiente-regional', label: 'Coeficiente regional' },
  { id: 'preguntas', label: 'Preguntas frecuentes' },
  { id: 'contacto', label: 'Contacto' },
]

const PILARES = [
  {
    icon: Trophy,
    title: 'Puntos por campeonato',
    text: 'Cada resultado aporta puntos según posición, tipo de campeonato y (en regionales) coeficiente de la región del equipo.',
  },
  {
    icon: Calculator,
    title: 'Ponderación temporal',
    text: 'El ranking actual suma los puntos de las últimas 4 temporadas con pesos decrecientes: 1.0, 0.8, 0.5 y 0.2.',
  },
  {
    icon: MapPin,
    title: 'Rankings por modalidad',
    text: 'Cada combinación de superficie y categoría tiene su propio ranking independiente.',
  },
]

const VENTANA_COEFICIENTE = [
  { label: 'Actual (T)', weight: DEFAULT_TEMPORAL_WEIGHTS.current },
  { label: 'T − 1', weight: DEFAULT_TEMPORAL_WEIGHTS.previous },
  { label: 'T − 2', weight: DEFAULT_TEMPORAL_WEIGHTS.twoAgo },
  { label: 'T − 3', weight: DEFAULT_TEMPORAL_WEIGHTS.threeAgo },
]

const sectionClass = 'scroll-mt-12 lg:scroll-mt-2'
const h3Class = 'font-display text-lg font-semibold text-content'

const AboutPage: React.FC = () => {
  usePageMeta({
    title: 'Cómo funciona',
    description:
      'Cómo se calcula el ranking FEDV: puntos por puesto, coeficiente regional y ponderación por temporada.',
  })

  const ce2ExampleCe1Teams = 12
  const [pointsTablesExpanded, setPointsTablesExpanded] = useState(false)

  return (
    <PageContainer>
      <JsonLd data={buildFaqPageSchema(ABOUT_FAQ_ITEMS)} />
      <PageHeader
        title="Cómo funciona el ranking FEDV"
        subtitle="Una guía sencilla para entender cómo se puntúan los campeonatos, cómo se suman los resultados y cómo se construye el ranking oficial."
      />

      <SectionNav items={SECCIONES} ariaLabel="Índice de la guía" className="lg:hidden" />

      <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 xl:gap-16">
        <aside className="hidden lg:block">
          <SectionNav items={SECCIONES} variant="rail" ariaLabel="Índice de la guía" title="En esta guía" />
        </aside>

        <div className="min-w-0 space-y-20">
          {/* En resumen: las tres ideas antes del detalle */}
          <section id="resumen" className={sectionClass} aria-labelledby="titulo-resumen">
            <SectionHeader id="titulo-resumen" eyebrow="En resumen" title="Cómo se calcula el ranking" />
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {PILARES.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="card relative flex flex-col" data-reveal>
                  <span
                    className="num absolute right-5 top-5 font-display text-3xl font-bold text-line-strong/70"
                    aria-hidden
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-subtle text-link ring-1 ring-inset ring-primary-500/15">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className={`${h3Class} mb-2`}>{title}</h3>
                  <p className="text-sm leading-relaxed text-content-muted">{text}</p>
                </li>
              ))}
            </ol>
            {/* Sustituye a la tabla de factores, que repetía los mismos cuatro
                pesos que la ventana del coeficiente. */}
            <div className="mt-6" data-reveal>
              <TemporalWeightChart />
            </div>
          </section>

          {/* Escala de puntos */}
          <section id="escala-puntos" className={sectionClass} aria-labelledby="titulo-escala">
            <SectionHeader
              id="titulo-escala"
              eyebrow="Paso 1"
              title="Escala de puntos"
              description="Cada vez que un equipo participa en un campeonato oficial, suma puntos según el puesto que consigue. Cuanto más arriba quede, más puntos recibe."
            />
            <div className="card">
              <p className="mb-4 text-content-muted">
                A partir del 8º puesto, la bajada de puntos es un poco más suave que entre los primeros puestos, pero la
                idea es siempre la misma: premiar las mejores clasificaciones.
              </p>
              <p className="mb-6 text-content-muted">
                Los campeonatos de España reparten más puntos que los regionales, pero en ambos casos se sigue la misma
                lógica: el campeón parte de una cifra base y el resto de puestos van bajando de forma progresiva.
              </p>

              <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                <PointsCurveTable
                  title="Campeonatos de España"
                  description="En 1ª división, el campeón recibe 1000 puntos. El 2º, el 3º y el resto de puestos reciben menos según la tabla."
                  getPoints={nationalCurvePoints}
                  expanded={pointsTablesExpanded}
                />

                <PointsCurveTable
                  title="Campeonatos regionales"
                  description={
                    <>
                      En un regional, el campeón parte de 100 puntos base. Esos puntos se multiplican después por el
                      coeficiente regional de la región del equipo. Puedes leer cómo funciona{' '}
                      <a href="#coeficiente-regional" className="font-medium text-link hover:text-brand-strong">
                        aquí
                      </a>
                      .
                    </>
                  }
                  getPoints={regionalCurvePoints}
                  expanded={pointsTablesExpanded}
                  maxExpandedPositions={20}
                />
              </div>

              <div className="mb-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setPointsTablesExpanded((prev) => !prev)}
                  className="btn-secondary inline-flex min-h-[44px] touch-manipulation items-center gap-1.5"
                  aria-expanded={pointsTablesExpanded}
                >
                  {pointsTablesExpanded ? 'Ver menos' : 'Ver tabla completa'}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-300 ${pointsTablesExpanded ? 'rotate-180' : ''}`}
                    aria-hidden
                  />
                </button>
              </div>

              <div className="rounded-xl border-l-4 border-accent-500 bg-surface-muted p-5">
                <h3 className={`${h3Class} mb-2`}>¿Y la 2ª división?</h3>
                <p className="text-sm text-content-muted">
                  La 2ª división no tiene una tabla aparte. Sigue la misma escala que la 1ª división: el campeón de 2ª
                  recibe los puntos del puesto inmediatamente posterior al último equipo de 1ª. Si en 1ª participan 12
                  equipos, el campeón de 2ª es el 13º de la escala nacional (no el 17º).
                </p>
                <p className="mt-3 text-sm text-content-muted">
                  Ejemplo: con {ce2ExampleCe1Teams} equipos en 1ª división, el campeón de 2ª recibe{' '}
                  <strong className="num text-content">{getPointsForPosition(1, 'CE2', ce2ExampleCe1Teams)}</strong>{' '}
                  puntos (puesto {ce2ExampleCe1Teams + 1} de la curva). Con 16 equipos en 1ª, serían{' '}
                  <strong className="num text-content">{getPointsForPosition(1, 'CE2', 16)}</strong> puntos.
                </p>
              </div>
            </div>
          </section>

          {/* Campeonatos nacionales vs regionales */}
          <section id="campeonatos" className={sectionClass} aria-labelledby="titulo-campeonatos">
            <SectionHeader id="titulo-campeonatos" eyebrow="Paso 2" title="Campeonatos nacionales y regionales" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <article className="card" data-reveal>
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-subtle">
                    <Award className="h-5 w-5 text-gold" aria-hidden />
                  </span>
                  <h3 className={h3Class}>CE1 — 1ª división</h3>
                </div>
                <p className="text-sm text-content-muted">
                  Campeonato de España de primera división. Puntos directos de la curva nacional desde el puesto 1.
                </p>
              </article>

              <article className="card" data-reveal>
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-silver-subtle">
                    <Award className="h-5 w-5 text-silver" aria-hidden />
                  </span>
                  <h3 className={h3Class}>CE2 — 2ª división</h3>
                </div>
                <p className="text-sm text-content-muted">
                  Campeonato de ascenso. Puntos de la curva nacional con offset según el tamaño de su 1ª asociada.
                </p>
              </article>

              <article className="card" data-reveal>
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bronze-subtle">
                    <Award className="h-5 w-5 text-bronze" aria-hidden />
                  </span>
                  <h3 className={h3Class}>Regional</h3>
                </div>
                <p className="text-sm text-content-muted">
                  Campeonatos autonómicos. Puntos base de la curva regional (ancla 100), multiplicados por el
                  coeficiente de la región del equipo.
                </p>
                <div className="mt-4 rounded-lg bg-brand-subtle p-3 text-center font-mono text-sm text-brand-strong">
                  puntos finales = puntos base × coeficiente regional
                </div>
                <p className="mt-2 text-xs text-content-subtle">Resultado redondeado a 2 decimales.</p>
              </article>
            </div>
          </section>

          {/* Coeficiente regional */}
          <section id="coeficiente-regional" className={sectionClass} aria-labelledby="titulo-coeficiente">
            <SectionHeader
              id="titulo-coeficiente"
              eyebrow="Paso 3"
              title="Coeficiente regional"
              action={
                <Link
                  to="/regiones"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-link hover:text-brand-strong"
                >
                  Ver coeficientes por región <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              }
            />

            <div className="card">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <div>
                  <h3 className={`${h3Class} mb-4`}>Qué mide</h3>
                  <p className="mb-4 text-content-muted">
                    Refleja la fortaleza relativa de cada región en el ámbito nacional. Solo se usan resultados de
                    campeonatos <strong>CE1 y CE2</strong>; los campeonatos regionales se excluyen del cálculo.
                  </p>
                  <p className="text-content-muted">
                    Se calcula al cierre de cada temporada, se almacena por temporada y modalidad, y se aplica a los
                    campeonatos <strong>REGIONAL de la temporada siguiente</strong> (coeficientes de T−1 → regionales de
                    T).
                  </p>
                </div>

                <div>
                  <h3 className={`${h3Class} mb-4`}>Fórmula</h3>
                  <div className="mb-5 overflow-x-auto rounded-xl bg-brand-subtle p-4 text-center font-mono text-sm text-brand-strong">
                    coef = clamp(1.0 + (pts_región − media) / media × 0.20, 0.80, 1.20)
                  </div>
                  <ol className="space-y-3 text-sm text-content-muted">
                    {[
                      'Sumar puntos CE1/CE2 de los equipos de cada región en una ventana de 4 temporadas, ponderados por antigüedad.',
                      'Calcular la media nacional (total ÷ número de regiones).',
                      'La desviación respecto a la media determina el coeficiente. El factor 0.20 corresponde al rango ±20% (techo 1.2 − 1.0).',
                    ].map((texto, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white dark:bg-primary-500">
                          {i + 1}
                        </span>
                        <p>
                          <strong className="text-content">Paso {i + 1}:</strong> {texto}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-8 border-t border-line pt-8 md:grid-cols-2">
                <div>
                  <h3 className={`${h3Class} mb-3`}>Ventana temporal (4 temporadas)</h3>
                  <dl className="grid grid-cols-4 gap-2">
                    {VENTANA_COEFICIENTE.map(({ label, weight }) => (
                      <div key={label} className="rounded-xl bg-surface-muted px-2 py-3 text-center">
                        <dt className="text-xs text-content-subtle">{label}</dt>
                        <dd className="num mt-1 font-display text-lg font-bold text-content">
                          ×{formatCoefficient(weight, 1)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div>
                  <h3 className={`${h3Class} mb-3`}>Parámetros y modalidades</h3>
                  <dl className="mb-4 divide-y divide-line text-sm text-content-muted">
                    <div className="flex justify-between py-1.5">
                      <dt>Mínimo (floor):</dt>
                      <dd className="num font-medium text-content">0.80</dd>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <dt>Máximo (ceiling):</dt>
                      <dd className="num font-medium text-content">1.20</dd>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <dt>Incremento de redondeo:</dt>
                      <dd className="num font-medium text-content">0.05</dd>
                    </div>
                  </dl>
                  <p className="text-sm text-content-muted">
                    Se calcula por separado para las <strong>6 modalidades</strong>: playa mixto, playa open, playa
                    femenino, césped mixto, césped open y césped femenino.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6" data-reveal>
              <RegionalCoeffExplainer />
            </div>
          </section>

          <FaqSection items={ABOUT_FAQ_ITEMS} id="preguntas" className={sectionClass} />

          {/* Contacto */}
          <section
            id="contacto"
            className={`${sectionClass} relative overflow-hidden rounded-card bg-slate-950 p-8 text-white shadow-lifted sm:p-10`}
            aria-labelledby="titulo-contacto"
          >
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-accent-500/25 blur-3xl"
              aria-hidden
            />
            <div
              className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-primary-500/30 blur-3xl"
              aria-hidden
            />
            <div className="relative">
              <h2 id="titulo-contacto" className="font-display text-display-sm font-bold">
                ¿Tienes preguntas?
              </h2>
              <p className="mt-3 max-w-xl text-slate-300">
                Si tienes alguna duda sobre el sistema de ranking o necesitas más información, contacta con FEDV.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="mailto:comitedeportivo@fedv.es"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                >
                  <Mail className="h-4 w-4" aria-hidden />
                  comitedeportivo@fedv.es
                </a>
                <a
                  href="https://fedv.es"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/25 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                >
                  fedv.es
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PageContainer>
  )
}

export default AboutPage
