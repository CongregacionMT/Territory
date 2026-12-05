import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  DestroyRef,
  signal,
  computed,
} from '@angular/core';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { CardService } from '@core/services/card.service';
import { CardButtonsData } from '@core/models/CardButtonsData';
import { SpinnerService } from '@core/services/spinner.service';
import { TerritoriesNumberData } from '@core/models/TerritoryNumberData';
import { LocalityData } from '@core/models/LocalityData';
import { MapData } from '@core/models/MapData';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { MyNextDepartureComponent } from '../../../../shared/components/my-next-departure/my-next-departure.component';
import { environment } from '@environments/environment';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { OfflinePackService } from '@core/services/offline-pack.service';

@Component({
  selector: 'app-territory-page',
  templateUrl: './territory-page.component.html',
  styleUrls: ['./territory-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, MyNextDepartureComponent],
})
export class TerritoryPageComponent implements OnInit {
  private readonly territorieDataService = inject(TerritoryDataService);
  private readonly spinner = inject(SpinnerService);
  private readonly destroyRef = inject(DestroyRef);
  public readonly cardService = inject(CardService);

  public territorioMaps = signal<CardButtonsData[]>([]);
  public localitiesWithTerritories = signal<LocalityData[]>([]);

  public authService = inject(AuthService);
  private readonly offlinePack = inject(OfflinePackService);

  /** Locality whose numbers are listed; the first one until the person picks another. */
  private readonly pickedLocality = signal<string | null>(null);
  /** Text typed in the search box: only the digits matter. */
  readonly query = signal('');

  readonly selectedLocality = computed<LocalityData | undefined>(() => {
    const localities = this.localitiesWithTerritories();
    return localities.find((l) => l.key === this.pickedLocality()) ?? localities[0];
  });

  /** Numbers of the selected locality that match the search. */
  readonly visibleTerritories = computed(() => {
    const digits = this.query().replaceAll(/\D/g, '');
    const territories = this.selectedLocality()?.territories ?? [];
    return digits ? territories.filter((t) => String(t.territorio).includes(digits)) : territories;
  });

  isAdmin = this.authService.isAdmin;
  isDriver = this.authService.isDriver;

  congregationName: string = environment.congregationName;
  localities: {
    name: string;
    key: string;
    territoryPrefix: string;
    storageKey: string;
    hasMap?: boolean;
    hasPreaching?: boolean;
    hasNumberedTerritories?: boolean;
  }[] = environment.localities || [];
  constructor() {}

  selectLocality(key: string): void {
    this.pickedLocality.set(key);
    this.query.set('');
  }

  onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  ngOnInit(): void {
    // Drivers open this list before going out: leave the maps ready on the phone.
    if (this.authService.isDriver()) this.offlinePack.ensureDownloaded();
    // Cargar mapas de localidades desde Firebase (ya vienen con links correctos)
    if (!sessionStorage.getItem('territorioMaps')) {
      this.spinner.cargarSpinner();
      this.territorieDataService
        .getMaps()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((map: MapData[]) => {
          // Los mapas vienen de Firebase con el link correcto (mariaTeresa, christophersen, etc.)
          if (map.length > 0) {
            const maps = map[0].maps;
            sessionStorage.setItem('territorioMaps', JSON.stringify(maps));
            this.territorioMaps.set(maps);
          }
          this.spinner.cerrarSpinner();
        });
    } else {
      const storedTerritorioMaps = sessionStorage.getItem('territorioMaps');
      const maps = storedTerritorioMaps
        ? (JSON.parse(storedTerritorioMaps) as CardButtonsData[])
        : [];
      this.territorioMaps.set(maps);
    }

    // Cargar y agrupar territorios por localidad
    this.territorieDataService
      .getNumberTerritory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((numbersArray: TerritoriesNumberData[]) => {
        // Reducimos el array para unificar por si vienen desglosados
        const mergedData = (numbersArray || []).reduce(
          (acc: TerritoriesNumberData, curr: TerritoriesNumberData) => ({ ...acc, ...curr }),
          {} as TerritoriesNumberData,
        );
        this.groupTerritoriesByLocality(mergedData);
      });
  }

  /**
   * Agrupa los territorios por localidad basándose en el prefijo de la colección
   */
  groupTerritoriesByLocality(numberTerritory: TerritoriesNumberData): void {
    const grouped = this.localities
      .filter((locality) => locality.hasNumberedTerritories)
      .map((locality) => {
        // Obtener territorios específicos de esta localidad usando su key
        const territories = numberTerritory[locality.key] || [];

        return {
          key: locality.key,
          name: locality.name,
          territoryPrefix: locality.territoryPrefix,
          territories: territories,
          hasNumberedTerritories: locality.hasNumberedTerritories,
        } as LocalityData;
      })
      .filter((locality) => locality.territories.length > 0);

    this.localitiesWithTerritories.set(grouped);
  }
}
