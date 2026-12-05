import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { DialogService } from '@core/services/dialog.service';
import { OfflinePackService } from '@core/services/offline-pack.service';
import { MapPreference, MapPreferenceService } from '@core/services/map-preference.service';
import { PendingReceiptsService } from '@core/services/pending-receipts.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

/** "Mapas sin conexión": what is on the device, and download / update / delete. */
@Component({
  selector: 'app-offline-maps-page',
  templateUrl: './offline-maps-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, IconComponent],
  providers: [DialogService],
})
export class OfflineMapsPageComponent {
  protected readonly pack = inject(OfflinePackService);
  protected readonly pendingReceipts = inject(PendingReceiptsService);
  private readonly dialog = inject(DialogService);
  protected readonly mapPreference = inject(MapPreferenceService);
  protected readonly mapChoices: { value: MapPreference; label: string; hint: string }[] = [
    {
      value: 'auto',
      label: 'Automático',
      hint: 'Google con internet; el guardado en el teléfono sin internet.',
    },
    { value: 'google', label: 'Siempre Google', hint: 'Necesita internet.' },
    {
      value: 'offline',
      label: 'Siempre el guardado',
      hint: 'Funciona sin internet, con o sin señal.',
    },
  ];

  protected readonly checking = signal(false);
  protected readonly checkedNoUpdate = signal(false);
  protected readonly failed = signal(false);

  protected readonly sizeMb = computed(() => this.pack.installedBytes() / (1024 * 1024));
  protected readonly percent = computed(() => Math.round(this.pack.progress() * 100));
  protected readonly territoryCount = computed(
    () => (this.pack.installed()?.files ?? []).filter((f) => f.path.endsWith('.kml')).length,
  );

  async download(): Promise<void> {
    this.failed.set(false);
    this.checkedNoUpdate.set(false);
    try {
      await this.pack.download();
    } catch {
      this.failed.set(true);
    }
  }

  async checkForUpdate(): Promise<void> {
    this.checking.set(true);
    this.checkedNoUpdate.set(false);
    const outdated = await this.pack.checkForUpdate();
    this.checking.set(false);
    this.checkedNoUpdate.set(!outdated);
  }

  async remove(): Promise<void> {
    const confirmed = await firstValueFrom(
      this.dialog.confirmDialog(
        'Los mapas se van a borrar de este teléfono. Para volver a verlos sin internet vas a tener que descargarlos de nuevo.',
        true,
        { title: 'Borrar mapas', confirmLabel: 'Borrar', cancelLabel: 'Cancelar' },
      ),
    );
    if (confirmed === true) await this.pack.remove();
  }
}
