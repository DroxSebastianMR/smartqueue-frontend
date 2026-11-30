# Arranque único con Docker

Este laboratorio levanta cinco servicios aislados: PostgreSQL, Redis, el servicio
de inferencia ML, NestJS y React/Vite. No utiliza Supabase ni servicios de pago.
La imagen de IA contiene el artefacto bootstrap versionado; es un modelo sintético
para demostración experimental, no un modelo validado en producción.

## Requisito

Iniciar Docker Desktop y permanecer en la raíz del repositorio.

## Levantar todo

```powershell
docker compose -f compose.experiments.yml up --build -d --wait
```

Una vez creado el proyecto, puedes iniciar el grupo **smartqueue-experiments** desde Docker Desktop. Si Docker se reinicia mientras el grupo está activo, los servicios arrancan de nuevo con el mismo volumen. Usa los controles del grupo para detener o iniciar toda la aplicación.

El seed habilita SmartQueue para Avengers: Doomsday al crear el catálogo de demostración. Los cambios posteriores del interruptor de Cartelera quedan guardados en PostgreSQL y se conservan al reiniciar.

Abrir:

- Aplicación y monitoreo: `http://127.0.0.1:5175/monitoring`
- API Swagger: `http://127.0.0.1:3001/api/docs`
- Salud de la IA: `http://127.0.0.1:5001/health`

La cuenta local de monitoreo es `admin@cinetrux.test` con contraseña
`CinetruxAdmin2026!`.

## Desarrollo con recarga automática

Con Docker Desktop abierto y las dependencias de Node instaladas en ambos
proyectos, ejecutar desde la raíz:

```powershell
node scripts/docker-local-dev.mjs
```

El comando mantiene PostgreSQL, Redis y ML en Docker, aplica migraciones a la
base local y ejecuta Vite en el puerto 5175 y NestJS en el 3001 desde los archivos
del equipo. Vite actualiza el navegador al guardar y NestJS se recompila cuando
cambia su carpeta `src`. Los cambios del esquema de Prisma se aplican al volver
a iniciar el comando. El script usa los datos del volumen local ya inicializado
por el arranque completo.

## Operación

Las imágenes del laboratorio se pueden construir sin detener el entorno de desarrollo.

```powershell
docker compose -f compose.experiments.yml build backend frontend ai
```

El comando genera `cinetrux/backend:local`, `cinetrux/frontend:local` y `cinetrux/ml:local`. PostgreSQL y Redis utilizan las imágenes oficiales configuradas en Compose.

## Monitoreo del sistema

- **Rendimiento y servicios** consulta NestJS, PostgreSQL, Redis y Flask cada cinco segundos. La gráfica muestra la utilización del bucle de eventos de Node.js y la proporción del límite del heap que está en uso. La memoria de Redis se muestra en MiB cuando el servidor carece de una cuota configurada.
- **SmartQueue ML** admite pruebas de 5 a 1.000 participantes en un evento privado. Los participantes se inyectan juntos y la cola avanza por turnos hasta vaciarse. El progreso se actualiza cada segundo. Las decisiones y porcentajes de errores y riesgo se registran al cerrar cada ventana de diez segundos.
- Para observar una reducción de cupos, prueba con 800 participantes en **Pico con fallos**. Las ventanas segunda y tercera añaden retraso y fallos simulados de checkout. Los intentos fallidos se pueden reintentar. El controlador utiliza las mediciones del escenario y la predicción real del modelo. Las ventanas que emplean el fallback reactivo dejan un hueco en la curva de predicción.
- La prueba está habilitada en desarrollo. Se ejecuta una demostración a la vez y el panel conserva el historial de las corridas. El entorno Docker usa el modelo bootstrap de demostración salvo que se configure otro artefacto.
- PostgreSQL conserva la sesión y el estado de la prueba. Si NestJS se reinicia, el panel vuelve a consultar y el proceso recupera la corrida desde los registros guardados. Las sesiones abiertas antes de incorporar este cambio requieren un nuevo inicio de sesión.
- Activa **SmartQueue · Alta demanda** desde **Cartelera → Gestión de cartelera → Gestionar** en una película publicada. Cada función abre su propia cola al abrir la venta. El límite inicial es de 12 accesos simultáneos y el controlador lo ajusta con la telemetría de cotizaciones. Los pases duran hasta cinco minutos. La opción **Volver a horarios** devuelve la capacidad de inmediato. Las cotizaciones siguen siendo simuladas.

## Comandos de diagnóstico

```powershell
docker compose -f compose.experiments.yml ps
docker compose -f compose.experiments.yml logs -f backend
docker compose -f compose.experiments.yml logs -f ai
docker compose -f compose.experiments.yml stop
```

`stop` conserva las evidencias locales. No usar `down -v` salvo que se desee
borrar intencionalmente PostgreSQL y Redis del laboratorio.
