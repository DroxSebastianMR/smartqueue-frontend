import { Navigate, useSearchParams, type RouteObject } from 'react-router-dom';
import { PATHS } from '@/app/router/constants/paths';
import { ProtectedRoute } from '@/app/router/guards/protected-route';
import { SystemMonitorPage } from '@/features/monitoring/pages/system-monitor-page';
import { AdminOverviewPage } from '@/features/admin/pages/admin-overview-page';
import { AdminMoviesPage } from '@/features/admin/pages/admin-movies-page';
import { AdminCinemaOperationsPage } from '@/features/admin/pages/admin-cinema-operations-page';
import { AdminCinemaRoomsPage } from '@/features/admin/pages/admin-cinema-rooms-page';
import { AdminTicketTariffsPage } from '@/features/admin/pages/admin-ticket-tariffs-page';
import { AdminCommercialPage } from '@/features/admin/pages/admin-commercial-page';
import { AdminConcessionsPage } from '@/features/admin/pages/admin-concessions-page';
import { PurchasePage } from '@/features/purchase/pages/purchase-page';
import { QueuePage } from '@/features/queue/pages/queue-page';
import { BookingLayout } from '@/layouts/booking/booking-layout';
import { AdminLayout } from '@/layouts/admin/admin-layout';
import { UserRole } from '@/features/auth/enums/user-role.enum';

function LegacyMoviesRoute() {
  const [search] = useSearchParams();
  const view = search.get('view');
  if (view === 'NOW_PLAYING' || view === 'UPCOMING' || view === 'PRESALE') {
    const params = new URLSearchParams(search);
    params.set('tab', 'publicacion');
    return <Navigate to={`${PATHS.ADMIN_CATALOG}?${params}`} replace />;
  }
  return <Navigate to={`${PATHS.ADMIN_CATALOG}?${search}`} replace />;
}

function LegacyMonitoringRoute({ view }: { view: string }) {
  const [search] = useSearchParams();
  const params = new URLSearchParams(search);
  params.set('tab', 'ml');
  params.set('vista', view);
  return <Navigate replace to={`${PATHS.MONITORING}?${params}`} />;
}

export const protectedRoutes: RouteObject[] = [
  { element: <ProtectedRoute />, children: [
    { element: <BookingLayout />, children: [
      { path: PATHS.QUEUE, element: <QueuePage /> },
      { path: PATHS.PURCHASE, element: <PurchasePage /> },
    ] },
  ] },
  { element: <ProtectedRoute allowedRoles={[UserRole.ADMIN]} />, children: [
    { element: <AdminLayout />, children: [
      { path: PATHS.ADMIN, element: <AdminOverviewPage /> },
      { path: PATHS.ADMIN_MOVIES, element: <LegacyMoviesRoute /> },
      { path: PATHS.ADMIN_CATALOG, element: <AdminMoviesPage /> },
      { path: PATHS.ADMIN_CINEMAS, element: <AdminCinemaOperationsPage key="cinemas" view="cinemas" /> },
      { path: PATHS.ADMIN_CINEMA_ROOMS_ROUTE, element: <AdminCinemaRoomsPage /> },
      { path: PATHS.ADMIN_SHOWTIMES, element: <AdminCinemaOperationsPage key="showtimes" view="showtimes" /> },
      { path: PATHS.ADMIN_TARIFFS, element: <AdminTicketTariffsPage /> },
      { path: PATHS.ADMIN_SALES, element: <AdminCommercialPage key="sales" /> },
      { path: PATHS.ADMIN_CONCESSIONS, element: <AdminConcessionsPage /> },
      { path: PATHS.ADMIN_REPORTS, element: <AdminCommercialPage key="reports" reports /> },
      { path: PATHS.MONITORING, element: <SystemMonitorPage /> },
      { path: PATHS.MONITORING_SATURATION, element: <LegacyMonitoringRoute view="saturation" /> },
      { path: PATHS.MONITORING_ANALYTICS, element: <LegacyMonitoringRoute view="analytics" /> },
      { path: PATHS.MONITORING_DECISIONS, element: <LegacyMonitoringRoute view="decisions" /> },
      { path: PATHS.MONITORING_EXPERIMENTS, element: <LegacyMonitoringRoute view="experiments" /> },
    ] },
  ] },
];
