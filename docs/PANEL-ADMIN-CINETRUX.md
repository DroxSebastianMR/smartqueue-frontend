# Panel administrativo de CineTrux

El resumen general utiliza PostgreSQL para consultar la operación del cine. Las corridas, la saturación y las decisiones de admisión se consultan en SmartQueue. La estructura visual toma como referencia el diseño entregado y reutiliza los componentes del catálogo.

## Diagnóstico y matriz

| Módulo | Estado | Trabajo pendiente |
| --- | --- | --- |
| Resumen general | Endpoint protegido y dashboard con filtros de sede y fecha, indicadores, programación y salud de ML. | Separar las comprobaciones de infraestructura para poder presentar la salud de la base incluso si falla la consulta del resumen. |
| Películas | Listado, alta de borrador, edición, publicación, retiro y archivo mediante la API existente. | Interfaz de versiones, piezas audiovisuales, clasificaciones, géneros y preventas. |
| Cartelera | Vistas de catálogo en cartelera y próximos estrenos. Las películas publicadas pueden asignarse a una sección con una prioridad o retirarse de ella. | Vista específica de preventas y programación por sede. |
| Cines, salas y butacas | Prisma contiene las entidades. Los repositorios hidratan sus instantáneas desde PostgreSQL. Los endpoints administrativos escriben en memoria. | Persistir transacciones y crear pantallas, incluido el editor de butacas. |
| Funciones y horarios | El esquema vincula funciones con salas y versiones. El servicio actual valida en memoria y el público consume la instantánea de funciones. | Guardar horarios en PostgreSQL, proteger el calendario frente a cambios concurrentes, publicar y conectar la cartelera pública. |
| Tarifas | Las funciones tienen precio base y moneda. | Definir vigencias, reglas especiales y alcance por sede. |
| Dulcería | Alta y edición persistentes de productos y categorías. Los productos visibles y sus categorías se reflejan en el menú público. | Disponibilidad por sede e inventario. |
| Reservas y ventas | Indicadores y disponibilidad por función calculados desde PostgreSQL. | Conectar el flujo público simulado con órdenes y entradas persistentes. |
| Reportes | Resumen de ventas, entradas, aforo y ocupación por sede con exportación CSV por función. | — |
| Auth y auditoría | Cuentas, sesiones y recuperación local en PostgreSQL. El navegador renueva la sesión y reintenta la consulta cuando vence el token de acceso. | Roles por sede y auditoría administrativa. |
| SmartQueue ML | Existen vistas de monitoreo, saturación, analítica, decisiones y experimentos. NestJS controla la admisión y Flask realiza la inferencia. | Revisar la ubicación de los selectores de corridas dentro del área de tecnología. |

## Indicadores

- El filtro de fecha usa la zona horaria de Lima. El gráfico abarca siete días a partir de la fecha seleccionada.
- Las funciones del día excluyen cancelaciones. Las entradas emitidas cuentan tickets pagados o usados de esas funciones. Las reservas activas cuentan órdenes pendientes cuya expiración todavía no ha llegado.
- La ocupación divide las entradas pagadas o usadas entre las butacas habilitadas para las funciones del día. Si no hay capacidad registrada, se muestra «Sin datos».
- Los ingresos simulados suman órdenes pagadas por moneda y por fecha de la función. Un total cero describe los registros disponibles en PostgreSQL. Las compras del prototipo que viven fuera de esas tablas quedan fuera de esas métricas.
- Los productos disponibles se cuentan a nivel global. El esquema actual no tiene disponibilidad de dulcería por sede.
- El estado de ML se comprueba contra el servicio configurado. Una respuesta saludable con el modelo sin cargar se muestra como degradada.

## Gestión comercial

- En `/admin/ventas` y `/admin/reportes`, el filtro por fechas se aplica al inicio de las funciones en hora de Lima. Se admiten hasta 31 días por consulta.
- Una venta confirmada corresponde a una orden pagada. Los compradores se deduplican por cuenta a partir de órdenes pagadas y entradas emitidas sin orden. Una entrada emitida tiene estado pagado o utilizado.
- Las butacas disponibles se calculan usando las mismas reglas que el mapa de compra. Las butacas habilitadas que estén emitidas o retenidas se descuentan de la disponibilidad. La tabla distingue una función agotada de una venta cerrada. El reporte mide ocupación sobre butacas habilitadas y excluye funciones canceladas de ese cálculo.
- En `/admin/dulceria` se administran productos y categorías, incluidos los combos. Las categorías aparecen en el menú público si tienen al menos un producto visible.
- Los endpoints `/api/v1/admin/commercial` y `/api/v1/admin/concessions` requieren sesión y permiso `CINEMA_MANAGE_GLOBAL`. El menú de Marketing y contenido se retiró del panel.

## Secuencia de implementación

1. Layout, navegación y resumen operativo. Mantener enlaces a destinos funcionales durante el desarrollo.
2. Completar los submódulos de catálogo existentes y verificar la propagación a la página pública.
3. Persistir sedes, salas y butacas. Recalcular capacidad al guardar el plano y bloquear cambios incompatibles con tickets o funciones vinculadas.
4. Persistir programación y publicación. Validar la duración y los intervalos de limpieza en una transacción que serialice las escrituras por sala y cubrir solicitudes concurrentes en pruebas de integración.
5. Completar dulcería, contenido y reportes comerciales sobre datos persistentes. Incorporar roles por sede y auditoría antes de ampliar permisos de escritura.

## Decisiones pendientes

- Definir carga de archivos frente al uso de URL para imágenes administrables.
- Definir alcance de tarifas especiales, vigencias y disponibilidad comercial por sede.
- Definir qué operaciones del prototipo generan órdenes y entradas persistentes y cuándo se revierte una operación simulada.
- Definir el catálogo de puestos del cine y las acciones que pueden ejecutar en cada sede.

## Verificación

- La API conectada a Supabase devolvió 14 películas publicadas, 5 sedes activas, 15 salas activas y 8 productos disponibles en la consulta general.
- La misma ruta devolvió HTTP 401 sin sesión, 403 con una cuenta cliente, 400 ante una fecha inexistente y 200 con una cuenta administrativa. El filtro por sede se verificó con una sede devuelta por la API.
- Pasaron las 57 pruebas previas del backend y dos pruebas nuevas del resumen para los límites de fecha en Lima y la distinción entre cero y un dato no disponible.

## Archivos de esta entrega

- `smartqueue-backend/src/app.module.ts` y `smartqueue-backend/src/modules/admin-overview/` registran, implementan y prueban la API del resumen.
- `smartqueue-frontend/src/layouts/admin/admin-layout.tsx` contiene el marco y la navegación.
- `smartqueue-frontend/src/features/admin/pages/`, `components/` y `constants/admin-styles.ts` contienen el resumen, la cartelera administrativa y sus controles.
- `smartqueue-frontend/src/features/admin/hooks/use-admin-movies.ts` y `services/admin-movies.service.ts` conectan las operaciones del catálogo con la API existente.
