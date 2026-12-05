import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { APP_VERSION } from '@core/config/app-version';
import { AppSessionService } from '@core/services/app-session.service';
import { AuthService } from '@core/services/auth.service';
import { CardReviewsService } from '@core/services/card-reviews.service';
import { ADMIN_MENU } from '@core/config/admin-menu';
import { PwaService } from '@core/services/pwa.service';
import { OfflinePackService } from '@core/services/offline-pack.service';
import { ThemePreference, ThemeService } from '@core/services/theme.service';
import { environment } from '@environments/environment';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

@Component({
  selector: 'app-more-page',
  templateUrl: './more-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TitleCasePipe, IconComponent],
})
export class MorePageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly pwa = inject(PwaService);
  private readonly session = inject(AppSessionService);
  protected readonly theme = inject(ThemeService);
  protected readonly pack = inject(OfflinePackService);

  protected readonly mapsStatusLabel = computed(() => {
    switch (this.pack.status()) {
      case 'ready':
        return 'Guardados en este teléfono';
      case 'update-available':
        return 'Hay una versión nueva';
      case 'downloading':
        return 'Descargando…';
      case 'unsupported':
        return 'No disponible en este navegador';
      case 'unavailable':
        return 'Todavía no disponibles';
      default:
        return 'Todavía no están en este teléfono';
    }
  });

  protected readonly congregationName = environment.congregationName;
  protected readonly appVersion = APP_VERSION;
  protected readonly adminMenu = ADMIN_MENU;
  protected readonly pendingReviews = inject(CardReviewsService).pendingCount;
  protected readonly themeOptions = THEME_OPTIONS;

  enableNotifications(): void {
    this.session.enableNotifications();
  }
}
