import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { SpinnerService } from '@core/services/spinner.service';
import { AppUpdateService } from '@core/services/app-update.service';
import { AppSessionService } from '@core/services/app-session.service';
import { AppShellComponent } from './layout/app-shell/app-shell.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppShellComponent],
})
export class AppComponent {
  private readonly spinner = inject(SpinnerService);
  private readonly appUpdate = inject(AppUpdateService);
  private readonly appSession = inject(AppSessionService);

  isLoading$ = this.spinner.isLoading;

  constructor() {
    this.appUpdate.start();
    // Salidas is the landing screen: warm its data (and the other sections') right at startup.
    this.appSession.warmUp();
  }
}
