import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
  viewChild,
  computed,
  effect,
  ChangeDetectionStrategy,
  DestroyRef,
} from '@angular/core';
import { Location, TitleCasePipe, NgClass } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormArray,
  FormControl,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { Timestamp } from '@angular/fire/firestore';
import { ActivatedRoute, Router } from '@angular/router';
import { CardService } from '@core/services/card.service';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { Subscription } from 'rxjs';
import { SpinnerService } from '@core/services/spinner.service';
import { NetworkService } from '@core/services/network.service';
import { ModalComponent } from '@shared/components/modal/modal.component';
import { FocusInvalidInputDirective } from '../../../../shared/directives/focus-invalid-input.directive';
import { CampaignService } from '@core/services/campaign.service';
import { AuthService } from '@core/services/auth.service';
import { environment } from '@environments/environment';

import { Card, CardApplesData } from '@core/models/Card';
import { User } from '@core/models/User';

import { TerritoryMapComponent } from '../../components/territory-map/territory-map.component';
import { MapViewComponent } from '../../components/map-view/map-view.component';
import { PendingReceiptsService } from '@core/services/pending-receipts.service';
import { MapPreference, MapPreferenceService } from '@core/services/map-preference.service';
import { OfflinePackService } from '@core/services/offline-pack.service';
import { settlesWithin } from '@shared/utils/settles-within';
import { todayIsoDate } from '@shared/utils/day-card.utils';
import { mapConfig } from '@core/config/maps.config';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

/** How long to wait for the server before treating the card as "saved, sending later". */
const SERVER_WAIT_MS = 5000;

@Component({
  selector: 'app-card-territory',
  templateUrl: './card-territory.component.html',
  styleUrls: ['./card-territory.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    FocusInvalidInputDirective,
    ModalComponent,
    NgClass,
    TitleCasePipe,
    TerritoryMapComponent,
    MapViewComponent,
    IconComponent,
  ],
})
export class CardTerritoryComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  public readonly cardService = inject(CardService);
  private readonly territorieDataService = inject(TerritoryDataService);
  private readonly spinner = inject(SpinnerService);
  public readonly networkService = inject(NetworkService);
  private readonly campaignService = inject(CampaignService);
  public readonly authService = inject(AuthService);
  private readonly pendingReceipts = inject(PendingReceiptsService);
  protected readonly mapPreference = inject(MapPreferenceService);
  private readonly offlinePack = inject(OfflinePackService);
  private readonly destroyRef = inject(DestroyRef);

  modalComponent = viewChild.required(ModalComponent);

  path = signal<string>('');
  /** Territory KML, when this congregation has one: the map then works offline. */
  readonly kmlUrl = computed(() => mapConfig?.maps?.[this.path()]?.kmlUrl ?? null);
  /** The saved-on-phone map is only an option when this territory has a KML. */
  readonly offlineMapKml = computed(() => {
    const kml = this.kmlUrl();
    if (!kml) return null;
    return this.mapPreference.resolve(this.networkService.isOnline()) === 'offline' ? kml : null;
  });
  protected readonly mapOptions: { value: MapPreference; label: string }[] = [
    { value: 'auto', label: 'Automático' },
    { value: 'google', label: 'Google' },
    { value: 'offline', label: 'Guardado' },
  ];
  card = signal<Card>({
    applesData: [],
    comments: '',
    creation: Timestamp.now(),
    driver: '',
    end: '',
    id: '',
    link: '',
    name: '',
    revision: false,
    start: '',
  });

  congregationKey: string = environment.congregationKey;
  dataLoaded = signal<boolean>(false);
  availableDrivers = signal<User[]>([]);

  isAdmin = this.authService.isAdmin;
  isDriver = this.authService.isDriver;
  loggedDriverName = this.authService.driverName;

  countTrueApples = signal<number>(0);
  countFalseApples = signal<number>(0);

  private readonly weekId = signal<string | null>(null);
  private readonly departureId = signal<string | null>(null);

  driverError = signal<boolean>(false);
  startError = signal<boolean>(false);
  endError = signal<boolean>(false);

  private readonly cardSubscription = signal<Subscription>(new Subscription());

  formCard = signal<FormGroup>(this.createFormCard());

  hasValidDriver = computed(() => this.formCard().get('driver')?.valid ?? false);
  hasValidStart = computed(() => this.formCard().get('start')?.valid ?? false);
  totalApples = computed(() => this.card().applesData?.length ?? 0);
  checkedApples = computed(
    () => this.card().applesData?.filter((apple: CardApplesData) => apple.checked)?.length ?? 0,
  );
  applesProgress = computed(() => {
    const total = this.totalApples();
    return total === 0 ? 0 : Math.round((this.checkedApples() / total) * 100);
  });
  isRevisionMode = signal<boolean>(false);

  constructor() {
    // Whichever map is shown, keep the maps on the phone so they are there when internet is not.
    effect(() => {
      if (this.kmlUrl()) this.offlinePack.ensureDownloaded();
    });
  }

  ngOnInit(): void {
    this.spinner.cargarSpinner();

    const queryParams = this.activatedRoute.snapshot.queryParams;
    if (queryParams['weekId']) this.weekId.set(String(queryParams['weekId']));
    if (queryParams['departureId']) this.departureId.set(String(queryParams['departureId']));

    const collectionParam = String(this.activatedRoute.snapshot.params['collection'] || '');
    if (collectionParam) {
      this.path.set(collectionParam);
    } else if (this.cardService.dataCard.link) {
      // Como fallback por si en la ruta no está y sí en la card
      this.path.set(this.cardService.dataCard.link);
    }

    if (this.cardService.dataCard.revision === true) {
      this.isRevisionMode.set(true);
      this.card.set(this.cardService.dataCard);

      const form = this.formCard();
      form.patchValue({ driver: this.card().driver });
      form.patchValue({ start: this.card().start });
      form.patchValue({ end: this.card().end });
      form.patchValue({ comments: this.card().comments });

      this.card().applesData?.forEach((apple: CardApplesData) => {
        const applesData: FormArray = form.get('applesData') as FormArray;
        applesData.push(new FormControl({ name: apple.name, checked: apple.checked }));
      });
      this.dataLoaded.set(true);
      this.spinner.cerrarSpinner();
    } else {
      this.isRevisionMode.set(false);
      const subscription = this.territorieDataService
        .getCardTerritorie(this.path())
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (cards) => {
            const validCard = cards?.find((c: Card) => Array.isArray(c.applesData)) ?? cards?.[0];

            if (!validCard) {
              console.warn('[CardTerritory] No se encontraron cards para este territorio.');
              this.dataLoaded.set(true);
              this.spinner.cerrarSpinner();
              return;
            }

            if (!validCard.applesData) {
              validCard.applesData = [];
            }

            this.card.set(validCard);
            this.countTrueApples.set(0);

            const form = this.formCard();
            form.patchValue({ comments: this.card().comments });
            const applesData: FormArray = form.get('applesData') as FormArray;
            applesData.clear();

            this.card().applesData?.forEach((apple: CardApplesData) => {
              applesData.push(new FormControl({ name: apple.name, checked: apple.checked }));
              if (apple.checked === true) {
                this.countTrueApples.update((count) => count + 1);
              }
            });

            this.applyStartDate(this.countTrueApples() !== 0);

            this.countTrueApples.set(0);
            this.applyDriverDefaultIfNeeded();
            this.dataLoaded.set(true);
            this.spinner.cerrarSpinner();
          },
          error: (err) => {
            console.error('Error fetching card:', err);
            this.spinner.cerrarSpinner();
            this.dataLoaded.set(true);
          },
        });
      this.cardSubscription.set(subscription);

      if (!this.networkService.isOnline()) {
        setTimeout(() => {
          if (!this.dataLoaded()) {
            this.spinner.cerrarSpinner();
            this.dataLoaded.set(true);
          }
        }, 1500);
      }
    }

    this.loadDriversOptions();
  }

  /**
   * A card with blocks already done keeps its start date. A new one proposes today,
   * without overwriting a date the person already chose.
   */
  private applyStartDate(inProgress: boolean): void {
    const form = this.formCard();
    if (inProgress) form.patchValue({ start: this.card().start });
    else if (!form.get('start')?.value) form.patchValue({ start: todayIsoDate() });
  }

  private createFormCard(): FormGroup {
    const cardData = this.card();
    return this.fb.group({
      driver: [
        cardData.driver,
        [(control: AbstractControl): ValidationErrors | null => Validators.required(control)],
      ],
      applesData: this.fb.array([]),
      start: [
        cardData.start,
        [(control: AbstractControl): ValidationErrors | null => Validators.required(control)],
      ],
      end: [cardData.end],
      comments: [cardData.comments],
    });
  }

  onCheckboxChange(e: { target: { value: string | undefined; checked: boolean } }): void {
    const target = e.target;
    const form = this.formCard();
    const applesData: FormArray = form.get('applesData') as FormArray;
    applesData.controls.forEach((item) => {
      const itemVal = item.value as CardApplesData;
      if (itemVal.name === target.value) {
        item.patchValue({ ...itemVal, checked: target.checked });
      }
    });
  }

  /** A block tapped on the map toggles like its checkbox. */
  onMapAppleToggle(name: string): void {
    const target = name.trim().toLowerCase();
    const apple = this.card().applesData?.find((a) => a.name?.trim().toLowerCase() === target);
    if (!apple) return;
    this.onAppleToggle(apple, { target: { checked: !apple.checked } } as unknown as Event);
  }

  onAppleToggle(apple: CardApplesData, event: Event): void {
    const input = event.target as HTMLInputElement;
    apple.checked = input.checked;
    this.onCheckboxChange({ target: { value: apple.name, checked: input.checked } });
    this.card.update((c) => {
      const apples = c.applesData ? [...c.applesData] : [];
      return { ...c, applesData: apples };
    });
  }

  get driver(): AbstractControl | null {
    return this.formCard().get('driver');
  }

  get start(): AbstractControl | null {
    return this.formCard().get('start');
  }

  openModal(pendingSync = false): void {
    const modal = this.modalComponent();
    if (modal) {
      modal.openModal(pendingSync);
    }
  }

  verifyUniqueCheck(arr: CardApplesData[]): CardApplesData[] {
    const checkbox = new Set<string>();
    const result: CardApplesData[] = [];

    for (const objet of arr) {
      if (objet.name && !checkbox.has(objet.name)) {
        checkbox.add(objet.name);
        result.push(objet);
      }
    }

    return result;
  }

  fillCard(): void {
    const form = this.formCard();
    const rawApples = (form.getRawValue() as { applesData?: CardApplesData[] }).applesData || [];
    const uniqueCheck = this.verifyUniqueCheck(rawApples);

    const currentCard = this.card();
    const formVal = form.getRawValue() as Partial<Card>;
    const updatedCard: Card = {
      ...currentCard,
      driver: formVal.driver ?? '',
      start: formVal.start ?? '',
      end: formVal.end ?? '',
      comments: formVal.comments ?? '',
      applesData: uniqueCheck,
    };

    this.card.set(updatedCard);
  }

  async submitForm(): Promise<void> {
    if (!this.validateForm()) return;

    this.spinner.cargarSpinner();
    this.fillCard();

    if (this.card().revision === true) await this.submitRevision();
    else await this.submitNewCard();
  }

  /** Shows the field errors and tells whether the card can be sent. */
  private validateForm(): boolean {
    const form = this.formCard();
    if (form.controls?.['driver'].invalid) {
      this.driverError.set(true);
      return false;
    }
    if (form.controls?.['start'].invalid) {
      this.startError.set(true);
      return false;
    }
    // Without an end date, the card can only be sent while some block is still pending.
    if (form.controls?.['end'].value === '') {
      const apples = (form.getRawValue() as { applesData?: CardApplesData[] }).applesData || [];
      const pending = apples.filter((apple) => apple.checked === false).length;
      this.countFalseApples.set(0);
      if (pending === 0) {
        this.endError.set(true);
        return false;
      }
    }
    this.driverError.set(false);
    this.startError.set(false);
    this.endError.set(false);
    return true;
  }

  /** An admin approving a card sent for review. */
  private async submitRevision(): Promise<void> {
    const currentCard = this.card();
    await this.territorieDataService.postCardTerritorie(currentCard, currentCard.link ?? '');
    await this.territorieDataService.putCardTerritorie(currentCard);
    const rawCampaign: unknown = this.campaignService.getCachedCampaign();
    if (
      rawCampaign &&
      typeof rawCampaign === 'object' &&
      'id' in rawCampaign &&
      typeof (rawCampaign as { id: string }).id === 'string'
    ) {
      await this.campaignService.updateCampaignStats(
        (rawCampaign as { id: string }).id,
        currentCard,
      );
    }
    await this.router.navigate(['/registro-territorios']);
    this.spinner.cerrarSpinner();
  }

  /** A driver sending a card. Works without internet: it is uploaded when there is connection. */
  private async submitNewCard(): Promise<void> {
    const updatedCard = { ...this.card(), creation: Timestamp.now() };
    this.card.set(updatedCard);

    // Firestore keeps the card on the device and uploads it by itself when there is internet,
    // so the person never waits for the server: at most a few seconds when online.
    const sent = this.territorieDataService.sendRevisionCardTerritorie(updatedCard);
    sent.catch((error: unknown) => console.error('[CardTerritory] Card upload failed:', error));
    const delivered = navigator.onLine && (await settlesWithin(sent, SERVER_WAIT_MS));

    const wId = this.weekId();
    const dId = this.departureId();
    if (wId && dId) {
      if (delivered) await this.territorieDataService.markDepartureAsReceived(wId, dId);
      else this.pendingReceipts.add({ weekId: wId, departureId: dId });
    }

    this.spinner.cerrarSpinner();
    this.openModal(!delivered);
  }

  isConductorMode(): boolean {
    return this.isDriver() && !this.isAdmin();
  }

  private loadDriversOptions(): void {
    if (!this.isConductorMode()) return;

    this.territorieDataService
      .getUsers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((users) => {
        const available = (users || [])
          .filter((user) => user.rol !== 'admin')
          .sort((a, b) => a.user.localeCompare(b.user));

        this.availableDrivers.set(available);
        this.applyDriverDefaultIfNeeded();
      });
  }

  private applyDriverDefaultIfNeeded(): void {
    if (!this.isConductorMode()) return;

    const form = this.formCard();
    const currentDriver = String(form.get('driver')?.value || '').trim();
    if (currentDriver) return;

    const ownName = this.loggedDriverName()?.trim() ?? '';
    if (!ownName) return;

    form.patchValue({ driver: ownName });
    form.get('driver')?.disable();
  }

  /**
   * Leaves without saving, back to where the person came from (a departure, the list of territories…).
   * Opened from an outside link there is no history, so go to the list instead.
   */
  goBack(): void {
    if (this.router.lastSuccessfulNavigation()?.previousNavigation) {
      this.location.back();
    } else {
      void this.router.navigate(['/territorios']);
    }
  }

  ngOnDestroy(): void {
    this.cardService.rollbackCard();

    const currentCard = this.card();
    const updatedCard = { ...currentCard, revision: false };
    this.card.set(updatedCard);

    this.cardService.dataCard.revision = false;
    this.cardSubscription().unsubscribe();
  }
}
