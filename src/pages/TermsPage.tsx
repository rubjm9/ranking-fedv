import React from 'react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import { usePageMeta } from '@/hooks/usePageMeta'

const TermsPage: React.FC = () => {
  usePageMeta({
    title: 'Términos',
    description: 'Términos de uso del ranking oficial de Ultimate Frisbee de la FEDV.',
  })

  return (
    <PageContainer>
      <PageHeader
        title="Términos de uso"
        subtitle="Condiciones de uso del sistema de ranking FEDV."
      />
      <div className="card prose-fedv max-w-3xl sm:p-10">
        <p>
          El uso de este sitio implica la aceptación de los presentes términos.
          El ranking publicado es oficial y gestionado por la FEDV.
        </p>
        <h2>
          Uso del contenido
        </h2>
        <p>
          Los datos de ranking, equipos y campeonatos pueden consultarse con fines
          informativos. La reproducción comercial requiere autorización expresa de la FEDV.
        </p>
        <h2>
          Exactitud de los datos
        </h2>
        <p>
          La FEDV trabaja para mantener la información actualizada. No obstante,
          pueden existir retrasos entre la celebración de campeonatos y la actualización del ranking.
        </p>
        <h2>
          Contacto
        </h2>
        <p>
          Para consultas, contacta en{' '}
          <a href="mailto:comitedeportivo@fedv.es">
            comitedeportivo@fedv.es
          </a>
          .
        </p>
      </div>
    </PageContainer>
  )
}

export default TermsPage
