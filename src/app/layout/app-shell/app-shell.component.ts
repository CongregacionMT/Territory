import { Location, NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { BreadcrumbService } from '@core/services/breadcrumb.service';
import { CardAlertsService } from '@core/services/card-alerts.service';
import { CardReviewsService } from '@core/services/card-reviews.service';
import { ADMIN_MENU } from '@core/config/admin-menu';
import { CardAlertBannerComponent } from '../../shared/components/card-alert-banner/card-alert-banner.component';
import { IconComponent, IconName } from '../../shared/ui/icon/icon.component';
import { environment } from '@environments/environment';

export interface ShellLink {
  label: string;
  route: string;
  icon: IconName;
}

const RAIL_STORAGE_KEY = 'rail-collapsed';

function readRailCollapsed(): boolean {
  try {
    return localStorage.getItem(RAIL_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const SALIDAS: ShellLink = { label: 'Salidas', route: '/salidas', icon: 'calendar' };
const CARRITO: ShellLink = { label: 'Carrito', route: '/carrito', icon: 'book' };
const TERRITORIOS: ShellLink = { label: 'Territorios', route: '/territorios', icon: 'map' };
const TARJETAS: ShellLink = { label: 'Tarjetas', route: '/mis-tarjetas', icon: 'cards' };
const MAS: ShellLink = { label: 'Más', route: '/mas', icon: 'more' };

/**
 * App frame: bottom navigation on phones, side rail on desktop.
 * Everyone sees Salidas and Carrito; drivers add Territorios and Tarjetas.
 */
@Component({
  selector: 'app-shell',
  templateUrl: './app-shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TitleCasePipe,
    NgTemplateOutlet,
    IconComponent,
    CardAlertBannerComponent,
  ],
})
export class AppShellComponent {
  private readonly auth = inject(AuthService);
  private readonly breadcrumbService = inject(BreadcrumbService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly cardAlerts = inject(CardAlertsService);
  private readonly cardReviews = inject(CardReviewsService);

  protected readonly congregationName = environment.congregationName;
  /** Nested pages get a "Volver" button; top-level sections are reached from the navigation. */
  protected readonly showBack = this.breadcrumbService.showBreadcrumb;
  protected readonly isDriver = this.auth.isDriver;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly driverName = this.auth.driverName;
  protected readonly adminMenu = ADMIN_MENU;

  /** Desktop side rail shows only icons when collapsed; the choice is remembered per device. */
  protected readonly railCollapsed = signal(readRailCollapsed());

  protected readonly links = computed<ShellLink[]>(() =>
    this.auth.isDriver() ? [SALIDAS, CARRITO, TERRITORIOS, TARJETAS, MAS] : [SALIDAS, CARRITO, MAS],
  );

  /**
   * Bubble on "Tarjetas": the driver's cards still to send and, for admins, every driver's delayed
   * card. Red when one is delayed; it pulses only when the delayed card is the person's own.
   */
  protected readonly cardBadge = computed(() => {
    const keys = new Set(
      [...this.cardAlerts.alerts(), ...this.cardAlerts.teamDelayed()].map(
        (alert) => `${alert.weekId}|${alert.departure.departureId}`,
      ),
    );
    const count = keys.size;
    if (count === 0) return null;
    const pulse = this.cardAlerts.delayed().length > 0;
    const late = pulse || this.cardAlerts.teamDelayed().length > 0;
    const what = this.auth.isAdmin() ? 'atrasada o sin enviar' : 'sin enviar';
    const label =
      count === 1 ? `tarjeta ${what}` : `tarjetas ${what.replace('atrasada', 'atrasadas')}`;
    return { count, late, pulse, label };
  });

  /** Bubble on "Más" and "Registro" for admins: cards sent by drivers waiting for review. */
  protected readonly reviewBadge = computed(() => {
    if (!this.auth.isAdmin()) return null;
    const count = this.cardReviews.pendingCount();
    if (count === 0) return null;
    return {
      count,
      late: false,
      pulse: false,
      label: count === 1 ? 'tarjeta por revisar' : 'tarjetas por revisar',
    };
  });

  protected toggleRail(): void {
    const collapsed = !this.railCollapsed();
    this.railCollapsed.set(collapsed);
    try {
      localStorage.setItem(RAIL_STORAGE_KEY, String(collapsed));
    } catch {
      // Storage can be blocked; the rail then only stays collapsed for this visit.
    }
  }

  /**
   * Back to where the person came from. When the page was opened from a link (no in-app history),
   * go up to the parent section instead of leaving the app.
   */
  protected goBack(): void {
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
      return;
    }
    const trail = this.breadcrumbService.breadcrumbs();
    const parent = trail.at(-2)?.route ?? '/salidas';
    void this.router.navigateByUrl(parent);
  }
}
