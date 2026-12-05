import { IconName } from '../../shared/ui/icon/icon.component';

export interface AdminLink {
  /** Full name, for the "Más" page. */
  label: string;
  /** Short name for the desktop side rail, read under its group title. */
  shortLabel: string;
  route: string;
  icon: IconName;
  /** Shows the number of cards waiting for review. */
  showsReviews?: boolean;
}

export interface AdminGroup {
  title: string;
  links: AdminLink[];
}

/** Administration tools, grouped by what they are about. Same order on phone and desktop. */
export const ADMIN_MENU: AdminGroup[] = [
  {
    title: 'Salidas',
    links: [
      {
        label: 'Editar salidas',
        shortLabel: 'Editar salidas',
        route: '/salidas/editar',
        icon: 'edit',
      },
      {
        label: 'Publicadores por grupo',
        shortLabel: 'Publicadores',
        route: '/salidas/gestion-publicadores',
        icon: 'users',
      },
      {
        label: 'Estadísticas de salidas',
        shortLabel: 'Estadísticas',
        route: '/salidas/estadisticas',
        icon: 'chart',
      },
    ],
  },
  {
    title: 'Territorios',
    links: [
      {
        label: 'Registro de territorios',
        shortLabel: 'Registro',
        route: '/registro-territorios',
        icon: 'cards',
        showsReviews: true,
      },
      {
        label: 'Estadísticas de territorios',
        shortLabel: 'Estadísticas',
        route: '/statistics',
        icon: 'chart',
      },
      { label: 'Campañas', shortLabel: 'Campañas', route: '/campaign', icon: 'map' },
    ],
  },
  {
    title: 'Personas',
    links: [
      {
        label: 'Usuarios y conductores',
        shortLabel: 'Usuarios',
        route: '/usuarios',
        icon: 'users',
      },
      {
        label: 'Visita del circuito',
        shortLabel: 'Visita del circuito',
        route: '/circuit-overseer',
        icon: 'calendar',
      },
    ],
  },
];
