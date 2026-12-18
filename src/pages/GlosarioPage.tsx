import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import JsonLd from '@/components/seo/JsonLd'
import { FilterBar, SearchField, ResultsLine } from '@/components/ui/FilterBar'
import EmptyState from '@/components/ui/EmptyState'
import { GLOSSARY_TERMS, type GlossaryTerm } from '@/constants/glossary'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useUrlDebouncedState } from '@/hooks/useUrlState'
import { buildDefinedTermSetSchema } from '@/utils/structuredData'
import { generateSlug } from '@/utils/slug'
import { cn } from '@/utils/cn'

const SITE_URL = import.meta.env.VITE_SITE_URL?.replace(/\/$/, '') ?? 'https://ranking.fedv.es'

const ABECEDARIO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('')

/** Sin tildes ni mayúsculas: «cesped» encuentra «Césped». La ñ se conserva. */
const normalizar = (texto: string) =>
  texto
    .toLowerCase()
    .split('ñ')
    .map((trozo) => trozo.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .join('ñ')

const inicial = (term: string) => normalizar(term.charAt(0)).toUpperCase()

const ordenados = [...GLOSSARY_TERMS].sort((a, b) => a.term.localeCompare(b.term, 'es'))

const GlosarioPage: React.FC = () => {
  usePageMeta({
    title: 'Glosario',
    description:
      'Glosario de términos del ranking de Ultimate Frisbee en España: CE1, CE2, coeficiente regional, modalidades y más.',
  })

  // Filtra con el valor inmediato (búsqueda instantánea); a la URL llega el diferido.
  const [query, setQuery] = useUrlDebouncedState('q', '', 250)

  const grupos = useMemo(() => {
    const q = normalizar(query.trim())
    const filtrados = q
      ? ordenados.filter((t) => normalizar(t.term).includes(q) || normalizar(t.definition).includes(q))
      : ordenados
    const mapa = new Map<string, GlossaryTerm[]>()
    filtrados.forEach((t) => {
      const letra = inicial(t.term)
      mapa.set(letra, [...(mapa.get(letra) ?? []), t])
    })
    return mapa
  }, [query])

  const total = Array.from(grupos.values()).reduce((n, g) => n + g.length, 0)

  return (
    <PageContainer>
      <JsonLd data={buildDefinedTermSetSchema(GLOSSARY_TERMS, SITE_URL)} />
      <PageHeader
        title="Glosario de Ultimate Frisbee"
        subtitle="Definiciones de términos del ranking FEDV para equipos, campeonatos y modalidades."
      />

      <FilterBar label="Buscar en el glosario">
        <SearchField
          id="buscar-glosario"
          value={query}
          onChange={setQuery}
          placeholder="Buscar un término o una palabra de la definición…"
          label="Buscar término"
        />
      </FilterBar>

      <nav aria-label="Índice alfabético" className="mb-6">
        <ol className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 sm:flex-wrap">
          {ABECEDARIO.map((letra) => {
            const disponible = grupos.has(letra)
            return (
              <li key={letra}>
                {disponible ? (
                  <a
                    href={`#letra-${letra}`}
                    className="num flex h-10 w-10 items-center justify-center rounded-lg bg-surface text-sm font-semibold text-content shadow-sm ring-1 ring-inset ring-line transition-colors hover:bg-primary-600 hover:text-white hover:ring-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    {letra}
                  </a>
                ) : (
                  <span
                    className="num flex h-10 w-10 items-center justify-center rounded-lg text-sm text-content-subtle/50"
                    aria-hidden
                  >
                    {letra}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>

      {query && <ResultsLine count={total} singular="término" plural="términos" onClear={() => setQuery('')} />}

      {total === 0 ? (
        <div className="card">
          <EmptyState
            title="Ningún término coincide"
            description={`No hay definiciones que contengan «${query}». Prueba con otra palabra.`}
          />
        </div>
      ) : (
        <div className="space-y-10">
          {Array.from(grupos.entries()).map(([letra, terminos]) => (
            <section
              key={letra}
              id={`letra-${letra}`}
              className="scroll-mt-4 sm:grid sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-6"
              aria-labelledby={`titulo-letra-${letra}`}
            >
              <h2
                id={`titulo-letra-${letra}`}
                className="mb-3 font-display text-display-sm font-bold text-primary-600 dark:text-primary-400 sm:sticky sm:top-28 sm:mb-0 sm:self-start"
              >
                {letra}
              </h2>
              <dl className="divide-y divide-line overflow-hidden rounded-card border border-line/70 bg-surface shadow-raised">
                {terminos.map(({ term, definition, link }) => (
                  <div
                    key={term}
                    id={generateSlug(term)}
                    className={cn('scroll-mt-4 p-5 sm:p-6', 'target:bg-brand-subtle/50')}
                  >
                    <dt className="font-display text-lg font-semibold text-content">{term}</dt>
                    <dd className="mt-1.5 max-w-3xl text-sm leading-relaxed text-content-muted">
                      {definition}
                      {link && (
                        <Link
                          to={link.to}
                          className="mt-3 flex w-fit items-center gap-1 font-semibold text-link hover:text-brand-strong"
                        >
                          {link.label}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </PageContainer>
  )
}

export default GlosarioPage
