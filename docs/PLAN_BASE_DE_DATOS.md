# Plan de la base de datos

Qué queda por hacer cuando Supabase esté conectado, y en qué orden. Escrito el 30 de diciembre de 2026.

**Punto de partida:** la corrección del cálculo y del cierre de subtemporadas está en la rama `claude/focused-pascal-spj7rn`, sin publicar. La base de datos real no se ha tocado.

**Reglas acordadas**

- La conexión empieza en modo solo lectura.
- Cada cambio en la base de datos se aprueba antes de hacerlo.
- Hasta terminar la fase 3, no cerrar playa mixto de 2026-27 ni pulsar «Actualización inteligente» en la web actual.

## Resumen

| Fase | Qué se hace | ¿Cambia datos? | ¿Hace falta para cerrar playa mixto? |
| --- | --- | --- | --- |
| 1 | Revisar la base de datos | No | Sí |
| 2 | Copia de seguridad y permisos | Solo permisos | Sí |
| 3 | Publicar y recalcular | Sí | Sí |
| 4 | Cerrar playa mixto de 2026-27 | Sí | — |
| 5 | Histórico fijo y cierre de temporada | Sí | No |
| 6 | Segunda revisión completa | No | No |
| 7 | Valorar el cambio a Neon | Aún no | No |

## Fase 1. Revisar la base de datos (solo lectura)

- [ ] **Estructura:** comparar las tablas reales con las migraciones del repositorio, que no coinciden del todo.
- [ ] **Permisos:** revisar los de lectura, escritura y registro.
- [ ] **Resultados:** buscar torneos sin resultados, posiciones repetidas, equipos o torneos inexistentes, y temporadas, superficies o categorías mal puestas.
- [ ] **Puntos:** recalcular aparte los puntos de todos los equipos y temporadas, y compararlos con los guardados. Hasta ahora solo se han comprobado cuatro equipos.
- [ ] **Coeficientes regionales:** comprobar que están todos. Si falta uno, hoy se aplica 1,0 sin avisar. Los de 2025-26 son los más urgentes, porque se usan en los regionales de 2026-27.
- [ ] **Ajustes manuales:** ver si queda alguno marcado. Los recálculos anteriores pueden haberlos borrado; en ese caso habrá que volver a ponerlos a mano.
- [ ] **Restos:** localizar filas de equipos que ya no tienen puntos pero siguen en el ranking.
- [ ] **Límite de filas:** confirmar el máximo por consulta configurado en Supabase.

**Resultado:** una lista de lo que está bien, lo que está mal y lo que se propone cambiar.

## Fase 2. Copia de seguridad y permisos

- [ ] Guardar una copia completa de la base de datos fuera de Supabase y comprobar que se puede restaurar.
- [ ] Revisar y ajustar los permisos de escritura y de registro.
- [ ] Probar que la web pública sigue leyendo y que el panel sigue guardando.

## Fase 3. Publicar la corrección y recalcular

- [ ] Preparar una comparación de antes y después por equipo y subtemporada, sin guardar nada. Se espera que cambie sobre todo la subtemporada 3 de cada año.
- [ ] Revisar y aprobar las diferencias.
- [ ] Publicar la rama.
- [ ] Recalcular. El ranking final de cada temporada no debería cambiar; si cambia, se para y se busca el motivo.
- [ ] Borrar las filas sobrantes encontradas en la fase 1.
- [ ] Comprobar en la web que las gráficas ya no suben y bajan sin motivo.

## Fase 4. Cerrar playa mixto de 2026-27

- [ ] Confirmar que todos los resultados están metidos: 1ª división, 2ª división y regionales.
- [ ] Cerrar la subtemporada 1 desde el panel.
- [ ] Comprobar que solo cambia playa mixto y que las demás modalidades conservan su último resultado al 100 %.

## Fase 5. Histórico fijo y cierre de temporada

- [ ] **Foto fija de cada cierre:** guardar posición y puntos de cada equipo, también por modalidad, con la fecha y quién cerró. Ahora se guardan el total global y la posición por modalidad, pero no los puntos por modalidad ni quién cerró, y un recálculo puede cambiarlo todo.
- [ ] **Estado de cada subtemporada y temporada:** abierta o cerrada, guardado de forma explícita. Ahora se deduce de si hay ranking guardado.
- [ ] **Reabrir:** una acción aparte para corregir algo ya cerrado, que deje constancia del cambio.
- [ ] **Arreglar «Cerrar temporada»:** ahora intenta escribir en columnas que no existen en la base de datos. Debe exigir las cuatro subtemporadas cerradas y dejar listos los coeficientes de la temporada siguiente.
- [ ] **Coeficientes que falten:** avisar en lugar de aplicar 1,0 en silencio.
- [ ] **Todo o nada:** que un cierre que falle a medias no deje datos a medio guardar.
- [ ] **Simplificar el panel:** ver el apartado siguiente.

## Simplificar el panel

Revisión hecha sobre el código. La mayor parte no depende de la base de datos y se puede adelantar.

**Flujo que debería quedar**

1. Meter los resultados de los campeonatos.
2. Cerrar la subtemporada. Ese botón hace todos los cálculos necesarios.
3. Al terminar las cuatro, cerrar la temporada.

Para corregir algo ya cerrado quedaría una sola acción aparte, «Recalcular todo», pensada para casos excepcionales.

**Botones repetidos**

| Ahora | Qué pasa | Propuesta |
| --- | --- | --- |
| Cerrar subtemporada | Calcula puntos y ranking, pero no revisa los puntos de cada puesto ni quita el aviso «Ranking desactualizado», que empuja a pulsar la actualización completa | Que haga todo y quite el aviso si no queda nada pendiente |
| Actualización inteligente | Repite los cálculos de todas las temporadas, incluidas las cerradas | Dejarla como «Recalcular todo», solo para administradores y con aviso |
| Regenerar puntos (temporada) | Es una parte de la actualización inteligente | Quitar |
| Reconstruir rankings | Es una parte de la actualización inteligente | Quitar |
| Recalcular coeficientes, en Temporadas | Es una parte de la actualización inteligente | Quitar |
| Recalcular coeficientes, en Regiones | Hace lo mismo para una sola temporada | Quitar cuando los cierres calculen los coeficientes |

**Pantallas**

- [ ] **Ranking:** el «Ranking actual» del panel está fijado a 2024-25 y las temporadas están escritas a mano. Corregirlo o enlazar al ranking público.
- [ ] **Temporadas y ranking:** las estadísticas salen vacías. Arreglarlas o quitarlas.
- [ ] **Importar/Exportar:** la pestaña de importación general solo dice «en desarrollo». Quitarla.
- [ ] **Resultados sueltos:** hay tres pantallas antiguas para crear, editar e importar resultados a las que ya no enlaza nada, y la de importar no funciona. Los resultados se meten desde el campeonato. Quitarlas.
- [ ] **Avisos:** el de ranking desactualizado sale dos veces en la misma página, y los de «subtemporada completa» no se generan nunca.
- [ ] **Panel de inicio:** pide «Actualizar ranking» a los siete días aunque no haya cambios. Quitar ese aviso. Las subtemporadas aparecen como «CE1 playa» o «CE2 playa»; deberían llamarse playa mixto, playa open y women, césped mixto, y césped open y women.
- [ ] **Regiones:** la ficha permite editar un coeficiente que el cálculo no usa. Quitarlo o conectarlo con el coeficiente por temporada y modalidad.

**Código antiguo**

- [ ] Quitar los restos de versiones anteriores que ya no usa ninguna pantalla: otro recálculo del ranking, otro cierre de temporada y servicios escritos para un servidor anterior.

## Fase 6. Segunda revisión completa

- [ ] Repetir las comprobaciones de la fase 1 con todo ya cambiado.
- [ ] Ensayar una temporada entera en una copia: cuatro cierres, una corrección y el cierre final.
- [ ] Revisar panel y web pública por si aparece algo que no esté en este plan.
- [ ] Quitar código y tablas que ya no se usen, y ordenar las migraciones para que reflejen la base de datos real.

## Fase 7. Valorar el cambio a Neon

Mejor después de la fase 6, para no mudar errores ni mezclar dos cambios grandes. El motivo es el plan gratuito de Supabase en general, no el límite de 1.000 filas, que ya está resuelto en el código.

Según la documentación de Neon consultada el 30 de diciembre de 2026:

- **Consultas:** tienen un cliente compatible con el de Supabase, así que la mayoría deberían funcionar igual. Hay que probarlo.
- **Usuarios:** las contraseñas no se pueden trasladar. Las personas que usan el panel tendrían que crear su cuenta de nuevo.
- **Gestión de usuarios:** la función que crea usuarios y asigna roles es propia de Supabase y habría que rehacerla.
- **Permisos:** hay que volver a crearlos y probarlos.
- **Plan gratuito:** 1 GB de datos, 5 GB de transferencia y 100 horas de cómputo al mes por proyecto. Si se agota la transferencia o el cómputo, la base de datos se detiene hasta el mes siguiente o hasta pasar a un plan de pago.
- **Copias:** en el plan gratuito se puede volver atrás hasta 6 horas y guardar una copia manual. Harían falta copias propias.

Antes de decidir:

- [ ] Medir en Supabase el tamaño de la base de datos y la transferencia mensual, y compararlos con esos límites.
- [ ] Anotar qué limitaciones de Supabase molestan de verdad y comprobar que Neon las resuelve.
- [ ] Probar la web con una copia en Neon, sin tocar la actual.

## Decisiones pendientes

1. **¿Quién puede cerrar y reabrir?** Propuesta: solo administradores.
2. **¿Se rehace el histórico desde 2021-22?** Propuesta: sí, una sola vez en la fase 3, y después queda fijo.
3. **¿Cuándo se calculan los coeficientes regionales?** Se pueden calcular los de cada modalidad al cerrar su subtemporada, o todos al cerrar la temporada. En los dos casos se aplican a los regionales de la temporada siguiente. Propuesta: al cerrar cada subtemporada, porque esos resultados ya no cambian.

Las decisiones 1 y 2 hacen falta para las fases 2 y 3. La 3 puede esperar a la fase 5.
