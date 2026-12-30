import React from 'react'
import { Link } from 'react-router-dom'
import AdminPageHeader from '@/components/layout/AdminPageHeader'

/**
 * Guía para quien lleve el panel sin conocerlo. Si cambia el proceso de cierre o
 * el nombre de un botón, hay que actualizarla a la vez.
 */

const linkClass = 'font-medium text-link underline underline-offset-2 hover:text-brand-strong'

const A: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className={linkClass}>
    {children}
  </Link>
)

const SECTIONS = [
  { id: 'proceso', title: 'El trabajo de una temporada' },
  { id: 'subtemporadas', title: 'Las cuatro subtemporadas' },
  { id: 'resultados', title: 'Meter campeonatos y resultados' },
  { id: 'botones', title: 'Qué hace cada botón' },
  { id: 'problemas', title: 'Si algo no cuadra' },
  { id: 'permisos', title: 'Quién puede hacer qué' },
]

const Section: React.FC<{ id: string; children: React.ReactNode }> = ({ id, children }) => (
  <section id={id} aria-labelledby={`${id}-titulo`} className="card scroll-mt-20 space-y-4">
    <h2 id={`${id}-titulo`} className="text-lg font-semibold text-content">
      {SECTIONS.find((s) => s.id === id)?.title}
    </h2>
    {children}
  </section>
)

const STEPS: Array<{ title: string; body: React.ReactNode }> = [
  {
    title: 'Crea los campeonatos',
    body: (
      <>
        En <A to="/admin/tournaments/new">Nuevo campeonato</A>. Puedes crearlos antes de que se jueguen, sin
        resultados.
      </>
    ),
  },
  {
    title: 'Mete los resultados cuando se jueguen',
    body: (
      <>
        Abre el campeonato desde <A to="/admin/tournaments">Campeonatos</A> y añade las posiciones.
      </>
    ),
  },
  {
    title: 'Cierra la subtemporada',
    body: (
      <>
        Cuando estén todos sus resultados, en <A to="/admin/seasons">Temporadas y ranking</A>. Ese botón calcula
        los puntos y actualiza el ranking público. No hay que hacer nada más.
      </>
    ),
  },
  {
    title: 'Repite con las cuatro subtemporadas',
    body: 'Siempre en orden: hasta que no se cierra una, no se puede cerrar la siguiente.',
  },
  {
    title: 'Cierra la temporada',
    body: 'Al final, en la misma página. Calcula los coeficientes que se aplicarán a los campeonatos regionales de la temporada siguiente.',
  },
]

const SUBSEASONS = [
  { n: 1, name: 'Playa mixto', updates: 'Playa mixto' },
  { n: 2, name: 'Playa open/women', updates: 'Playa open y playa women' },
  { n: 3, name: 'Césped mixto', updates: 'Césped mixto' },
  { n: 4, name: 'Césped open/women', updates: 'Césped open y césped women' },
]

const BUTTONS = [
  {
    name: 'Cerrar subtemporada',
    what: 'Calcula los puntos y publica el ranking con los nuevos resultados.',
    when: 'Una vez, cuando estén todos los resultados.',
  },
  {
    name: 'Recalcular',
    what: 'Repite los cálculos de una subtemporada ya cerrada.',
    when: 'Si has cambiado un resultado de esa subtemporada.',
  },
  {
    name: 'Cerrar temporada',
    what: 'Calcula los coeficientes regionales de la temporada siguiente.',
    when: 'Una vez, tras cerrar las cuatro subtemporadas.',
  },
  {
    name: 'Recalcular todo',
    what: 'Rehace todas las temporadas, también las cerradas. Puede cambiar el histórico.',
    when: 'Solo si se corrige una temporada ya terminada. Solo lo ven los administradores.',
  },
]

const PROBLEMS: Array<{ question: string; answer: React.ReactNode }> = [
  {
    question: 'He metido mal un resultado',
    answer:
      'Edita el campeonato y corrígelo. Si su subtemporada sigue abierta, no hay que hacer nada más. Si ya estaba cerrada, aparecerá el aviso «Ranking desactualizado», que dice qué botón pulsar y desaparece al hacerlo.',
  },
  {
    question: 'He cerrado una subtemporada y faltaba un campeonato',
    answer:
      'Crea el campeonato con sus resultados y pulsa «Recalcular» en esa subtemporada. No hace falta volver a abrirla.',
  },
  {
    question: 'Hay un error en una temporada ya terminada',
    answer:
      'Corrige el resultado y avisa a un administrador para que pulse «Recalcular todo».',
  },
  {
    question: 'No me deja cerrar una subtemporada',
    answer:
      'El mensaje dice qué falta. Lo normal es que quede por cerrar la anterior o que haya un resultado cambiado sin recalcular.',
  },
  {
    question: 'Este año no se ha jugado una subtemporada',
    answer:
      'Ciérrala igualmente para poder seguir. Contará como una temporada sin puntos en esas modalidades, y el panel te pedirá que lo confirmes. Si tienes dudas, consúltalo antes con la federación.',
  },
  {
    question: 'No me deja borrar un campeonato',
    answer:
      'Si tiene resultados, primero hay que borrarlos. Al intentarlo desde la lista de campeonatos, el panel te ofrece hacerlo.',
  },
  {
    question: 'No encuentro un equipo al meter las posiciones',
    answer: (
      <>
        Compruébalo en <A to="/admin/teams">Equipos</A>: puede estar con otro nombre. Si es nuevo, créalo primero. No
        crees dos veces el mismo equipo, porque sus puntos quedarían repartidos.
      </>
    ),
  },
]

const AdminGuidePage: React.FC = () => (
  <div className="max-w-4xl space-y-6">
    <AdminPageHeader
      title="Guía del panel"
      subtitle="Todo lo que hay que hacer para llevar el ranking, paso a paso"
    />

    <div className="rounded-xl border border-primary-500/40 bg-brand-subtle p-4 text-content">
      <p>
        <strong>¿Por dónde empiezo?</strong> Por el <A to="/admin/dashboard">Dashboard</A>. El recuadro «Qué toca
        ahora» te dice siempre cuál es el siguiente paso. Esta guía es para cuando quieras saber más.
      </p>
    </div>

    <nav aria-label="Contenido de la guía">
      <ul className="flex flex-wrap gap-2">
        {SECTIONS.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className="inline-flex min-h-[36px] items-center rounded-full border border-line bg-surface px-3 text-sm text-content-muted hover:border-brand-strong/40 hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>

    <Section id="proceso">
      <ol className="space-y-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-semibold text-white"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="font-medium text-content">{step.title}</h3>
              <p className="text-content-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>

    <Section id="subtemporadas">
      <p className="text-content-muted">
        Cada temporada se divide en cuatro partes. Al cerrar una, el ranking solo cambia en sus modalidades; las demás
        conservan su último resultado hasta que les toque.
      </p>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-content-muted">
              <th className="py-2 pr-4 font-medium">Orden</th>
              <th className="py-2 pr-4 font-medium">Subtemporada</th>
              <th className="py-2 font-medium">Qué actualiza</th>
            </tr>
          </thead>
          <tbody>
            {SUBSEASONS.map((s) => (
              <tr key={s.n} className="border-b border-line last:border-b-0">
                <td className="py-2 pr-4 text-content-muted">{s.n}</td>
                <td className="py-2 pr-4 font-medium text-content">{s.name}</td>
                <td className="py-2 text-content">{s.updates}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-content-muted">
        Cómo se reparten los puntos y cuánto cuenta cada temporada está explicado en la web pública, en{' '}
        <A to="/como-funciona">Cómo funciona</A>.
      </p>
    </Section>

    <Section id="resultados">
      <ul className="list-disc space-y-2 pl-5 text-content-muted">
        <li>
          <strong className="text-content">Tipo.</strong> Elige 1ª división, 2ª división o regional. En los regionales
          hay que indicar la región.
        </li>
        <li>
          <strong className="text-content">Primero la 1ª, después la 2ª.</strong> Al crear la 2ª división, elige su
          campeonato de 1ª asociado: los puntos de la 2ª siguen donde acaba la 1ª.
        </li>
        <li>
          <strong className="text-content">Posiciones.</strong> Añádelas de una en una o usa «Pegar listado», con un
          equipo por línea en orden de clasificación. Los nombres tienen que coincidir con los del panel.
        </li>
        <li>
          <strong className="text-content">Puntos.</strong> Se calculan solos a partir de la posición.
        </li>
        <li>
          <strong className="text-content">Varios a la vez.</strong> En <A to="/admin/import-export">Importar</A> hay
          una plantilla de Excel. Al terminar, revisa las advertencias: si un nombre no coincide, ese equipo no se
          guarda.
        </li>
      </ul>
    </Section>

    <Section id="botones">
      <p className="text-content-muted">
        Todos están en <A to="/admin/seasons">Temporadas y ranking</A>.
      </p>
      <dl className="divide-y divide-line">
        {BUTTONS.map((button) => (
          <div key={button.name} className="py-3 first:pt-0 last:pb-0">
            <dt className="font-medium text-content">{button.name}</dt>
            <dd className="text-content-muted">
              {button.what} <span className="text-content">Cuándo:</span> {button.when}
            </dd>
          </div>
        ))}
      </dl>
    </Section>

    <Section id="problemas">
      <dl className="divide-y divide-line">
        {PROBLEMS.map((problem) => (
          <div key={problem.question} className="py-3 first:pt-0 last:pb-0">
            <dt className="font-medium text-content">{problem.question}</dt>
            <dd className="text-content-muted">{problem.answer}</dd>
          </div>
        ))}
      </dl>
    </Section>

    <Section id="permisos">
      <ul className="list-disc space-y-2 pl-5 text-content-muted">
        <li>
          <strong className="text-content">Editores:</strong> equipos, regiones, campeonatos, resultados y todos los
          cierres.
        </li>
        <li>
          <strong className="text-content">Administradores:</strong> lo mismo, y además «Recalcular todo» y la gestión
          de usuarios.
        </li>
      </ul>
    </Section>
  </div>
)

export default AdminGuidePage
