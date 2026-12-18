import React from 'react'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import { usePageMeta } from '@/hooks/usePageMeta'

const PrivacyPage: React.FC = () => {
  usePageMeta({
    title: 'Privacidad',
    description: 'Política de privacidad del ranking FEDV: tratamiento de datos, cookies y contacto.',
  })

  return (
    <PageContainer>
      <PageHeader
        title="Política de privacidad"
        subtitle="Información sobre el tratamiento de datos en el sistema de ranking FEDV."
      />
      <div className="card prose-fedv max-w-3xl sm:p-10">
        <p>
          La Federación Española de Disco Volador (FEDV) gestiona este sitio con fines
          informativos sobre el ranking oficial de Ultimate Frisbee en España.
        </p>
        <h2>
          Datos que recopilamos
        </h2>
        <p>
          El sitio público muestra datos deportivos de equipos, campeonatos y regiones.
          El acceso al panel de administración requiere autenticación y queda
          restringido al personal autorizado.
        </p>
        <h2>
          Cookies y analítica
        </h2>
        <p>
          Este sitio usa Google Analytics 4 para elaborar estadísticas de uso
          de las páginas públicas (por ejemplo, ranking, equipos o campeonatos).
          La navegación implica la aceptación de estas cookies, que se usan
          únicamente con ese fin. Las rutas del panel de administración no
          se envían a Analytics.
        </p>
        <h2>
          Contacto
        </h2>
        <p>
          Para consultas sobre privacidad, contacta en{' '}
          <a href="mailto:comitedeportivo@fedv.es">
            comitedeportivo@fedv.es
          </a>
          .
        </p>
      </div>
    </PageContainer>
  )
}

export default PrivacyPage
