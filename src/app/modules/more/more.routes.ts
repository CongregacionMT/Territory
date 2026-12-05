import { Routes } from '@angular/router';
import { MorePageComponent } from './pages/more-page/more-page.component';

export const ROUTES: Routes = [
  {
    path: '',
    children: [
      { path: '', component: MorePageComponent },
      {
        path: 'mapas',
        loadComponent: () =>
          import('./pages/offline-maps-page/offline-maps-page.component').then(
            (m) => m.OfflineMapsPageComponent,
          ),
        data: { breadcrumb: 'Mapas sin conexión' },
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
