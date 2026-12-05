import { Routes } from '@angular/router';
import { roleGuard } from '@core/guards/role.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'salidas' },
  { path: 'home', redirectTo: 'salidas' },
  {
    path: 'mas',
    loadChildren: () => import('./modules/more/more.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Más' },
  },
  {
    path: 'territorios',
    loadChildren: () => import('./modules/territory/territory.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Territorios' },
  },
  {
    path: 'carrito',
    loadChildren: () => import('./modules/cart/cart.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Carrito' },
  },
  {
    path: 'salidas',
    loadChildren: () => import('./modules/departures/departures.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Salidas', preload: true },
  },
  {
    path: 'registro-territorios',
    canActivate: [roleGuard('admin')],
    loadChildren: () =>
      import('./modules/assignment-record/assignment-record.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Registro' },
  },
  {
    path: 'statistics',
    canActivate: [roleGuard('admin')],
    loadChildren: () => import('./modules/statistics/statistics.routes').then((m) => m.ROUTES),
    data: { scrollPositionRestoration: 'top', breadcrumb: 'Estadísticas' },
  },
  {
    path: 'campaign',
    canActivate: [roleGuard('admin')],
    loadChildren: () => import('./modules/campaign/campaign.routes').then((m) => m.ROUTES),
    data: { scrollPositionRestoration: 'top', breadcrumb: 'Campaña' },
  },
  {
    path: 'circuit-overseer',
    loadChildren: () =>
      import('./modules/circuit-overseer/circuit-overseer.routes').then((m) => m.ROUTES),
    data: { scrollPositionRestoration: 'top', breadcrumb: 'Visita' },
  },
  {
    path: 'usuarios',
    canActivate: [roleGuard('admin')],
    loadChildren: () => import('./modules/users/users.routes').then((m) => m.routes),
    data: { breadcrumb: 'Usuarios' },
  },
  {
    path: 'mis-tarjetas',
    canActivate: [roleGuard('driver')],
    loadChildren: () =>
      import('./modules/driver-dashboard/driver-dashboard.routes').then(
        (m) => m.DRIVER_DASHBOARD_ROUTES,
      ),
    data: { breadcrumb: 'Mis Tarjetas' },
  },
  {
    path: 'auth',
    loadChildren: () => import('./modules/auth/auth.routes').then((m) => m.ROUTES),
    data: { breadcrumb: 'Autenticación' },
  },
  {
    path: '**',
    redirectTo: 'salidas',
  },
];
