import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardTerritoryComponent } from './card-territory.component';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { SpinnerService } from '@core/services/spinner.service';
import { CardService } from '@core/services/card.service';
import { CampaignService } from '@core/services/campaign.service';
import { NetworkService } from '@core/services/network.service';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Subject, of } from 'rxjs';
import { todayIsoDate } from '../../../../shared/utils/day-card.utils';
import { Location } from '@angular/common';
import { Component, Input, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { PendingReceiptsService } from '@core/services/pending-receipts.service';
import { MapPreferenceService } from '@core/services/map-preference.service';
import { TerritoryMapComponent } from '../../components/territory-map/territory-map.component';
import { ModalComponent as ModalComponent_1 } from '../../../../shared/components/modal/modal.component';

@Component({
  selector: 'app-territory-map',
  template: '',
  standalone: true,
})
class MockTerritoryMapComponent {
  @Input() path: any;
  @Input() collection: any;
  @Input() congregationKey: any;
}

@Component({
  selector: 'app-modal',
  template: '',
  standalone: true,
})
class MockModalComponent {
  @Input() idModal: any;
  @Input() titleModal: any;
  @Input() routeLink: any;
  @Input() width: any;
  openModal() {}
}

describe('CardTerritoryComponent', () => {
  let component: CardTerritoryComponent;
  let fixture: ComponentFixture<CardTerritoryComponent>;
  let mockTerritoryDataService: any;
  let mockCardService: any;
  let mockSpinnerService: any;
  let mockCampaignService: any;
  let mockNetworkService: any;
  let mockActivatedRoute: any;

  beforeEach(async () => {
    mockTerritoryDataService = {
      getCardTerritorie: vi
        .fn()
        .mockReturnValue(of([{ applesData: [{ name: 'A1', checked: true }] }])),
      postCardTerritorie: vi.fn().mockResolvedValue(true),
      putCardTerritorie: vi.fn().mockResolvedValue(true),
      sendRevisionCardTerritorie: vi.fn().mockResolvedValue(true),
      getUsers: vi.fn().mockReturnValue(of([])),
    };

    mockCardService = {
      dataCard: { revision: false },
      rollbackCard: vi.fn(),
    };

    mockSpinnerService = {
      cargarSpinner: vi.fn(),
      cerrarSpinner: vi.fn(),
    };

    mockCampaignService = {
      getCachedCampaign: vi.fn().mockReturnValue(null),
      updateCampaignStats: vi.fn(),
    };

    mockNetworkService = {
      isOnline: vi.fn().mockReturnValue(true),
    };

    mockActivatedRoute = {
      snapshot: { params: { collection: 'test-coll' }, queryParams: {} },
    };

    await TestBed.configureTestingModule({
      imports: [CardTerritoryComponent, ReactiveFormsModule],
      providers: [
        provideRouter([]),
        { provide: TerritoryDataService, useValue: mockTerritoryDataService },
        { provide: CardService, useValue: mockCardService },
        { provide: SpinnerService, useValue: mockSpinnerService },
        { provide: CampaignService, useValue: mockCampaignService },
        { provide: NetworkService, useValue: mockNetworkService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
    })
      .overrideComponent(CardTerritoryComponent, {
        remove: { imports: [TerritoryMapComponent, ModalComponent_1] },
        add: { imports: [MockTerritoryMapComponent, MockModalComponent] },
      })
      .compileComponents();
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create and load new territory card', () => {
    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(mockSpinnerService.cargarSpinner).toHaveBeenCalled();
    expect(mockTerritoryDataService.getCardTerritorie).toHaveBeenCalledWith('test-coll');
    expect(component.card().applesData).toHaveLength(1);
    expect(component.dataLoaded()).toBe(true);
  });

  it('should load card for revision if set in CardService', () => {
    mockCardService.dataCard = {
      revision: true,
      driver: 'Test Driver',
      start: '2023-01-01',
      end: '2023-01-02',
      comments: 'Test',
      applesData: [{ name: 'A1', checked: false }],
    };

    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.card().driver).toBe('Test Driver');
    expect(component.isRevisionMode()).toBe(true);
    expect(component.formCard().get('driver')?.value).toBe('Test Driver');
  });

  it('should handle offline mode by forcing spinner to close', () => {
    vi.useFakeTimers();
    mockNetworkService.isOnline.mockReturnValue(false);
    mockTerritoryDataService.getCardTerritorie.mockReturnValue(of()); // Doesn't emit anything

    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.dataLoaded()).toBe(false);

    vi.advanceTimersByTime(1500); // Trigger setTimeout

    expect(component.dataLoaded()).toBe(true);
    vi.useRealTimers();
  });

  it('should validate form and prevent submit if invalid', async () => {
    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // Clear required driver field
    component.formCard().patchValue({ driver: '' });

    await component.submitForm();

    expect(component.driverError()).toBe(true);
    expect(mockTerritoryDataService.sendRevisionCardTerritorie).not.toHaveBeenCalled();
  });

  it('should update applesData on checkbox change', () => {
    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const event = { target: { value: 'A1', checked: false } };
    component.onCheckboxChange(event);

    const applesDataArray = component.formCard().get('applesData')?.value;
    expect(applesDataArray[0].checked).toBe(false);
  });

  it('should verify unique check', () => {
    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;

    const duplicateApples = [
      { name: 'A1', checked: true },
      { name: 'A1', checked: false },
    ];

    const result = component.verifyUniqueCheck(duplicateApples);
    expect(result).toHaveLength(1);
    expect(result[0].checked).toBe(true);
  });

  it('should submit new card', async () => {
    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // Fill valid form
    component.formCard().patchValue({ driver: 'Test', start: '2023-01-01', end: '2023-01-02' });

    // Mock modalComponent to avoid error if viewChild is not resolved in test
    vi.spyOn(component, 'openModal').mockImplementation(() => {});

    await component.submitForm();

    expect(mockTerritoryDataService.sendRevisionCardTerritorie).toHaveBeenCalled();
  });

  it('should submit revised card', async () => {
    mockCardService.dataCard = {
      revision: true,
      driver: 'Test Driver',
      start: '2023-01-01',
      end: '2023-01-02',
      comments: 'Test',
      applesData: [{ name: 'A1', checked: false }],
    };

    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(CardTerritoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    await component.submitForm();

    expect(mockTerritoryDataService.postCardTerritorie).toHaveBeenCalled();
    expect(mockTerritoryDataService.putCardTerritorie).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/registro-territorios']);
  });

  describe('start date', () => {
    const start = (apples: { name: string; checked: boolean }[]): unknown => {
      mockTerritoryDataService.getCardTerritorie.mockReturnValue(
        of([{ applesData: apples, start: '2026-01-05' }]),
      );
      fixture = TestBed.createComponent(CardTerritoryComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      return component.formCard().get('start')?.value;
    };

    it('proposes today on a new card', () => {
      expect(start([{ name: 'A1', checked: false }])).toBe(todayIsoDate());
    });

    it('keeps the date of a card that is already in progress', () => {
      expect(start([{ name: 'A1', checked: true }])).toBe('2026-01-05');
    });

    it('does not overwrite a chosen date when the card is loaded again', () => {
      const cards = new Subject<unknown[]>();
      mockTerritoryDataService.getCardTerritorie.mockReturnValue(cards);
      fixture = TestBed.createComponent(CardTerritoryComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      const fresh = { applesData: [{ name: 'A1', checked: false }] };

      cards.next([fresh]);
      component.formCard().patchValue({ start: '2026-03-01' });
      cards.next([fresh]);

      expect(component.formCard().get('start')?.value).toBe('2026-03-01');
    });
  });

  describe('Cancelar', () => {
    const create = (): void => {
      fixture = TestBed.createComponent(CardTerritoryComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    it('goes back in history when the person arrived from inside the app', () => {
      create();
      vi.spyOn(TestBed.inject(Router), 'lastSuccessfulNavigation', 'get').mockReturnValue(
        signal({ previousNavigation: {} } as never),
      );
      const back = vi.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => undefined);

      component.goBack();

      expect(back).toHaveBeenCalled();
    });

    it('goes to the list of territories, not the admin register, when opened from a link', () => {
      create();
      vi.spyOn(TestBed.inject(Router), 'lastSuccessfulNavigation', 'get').mockReturnValue(
        signal(null),
      );
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      component.goBack();

      expect(navigate).toHaveBeenCalledWith(['/territorios']);
    });

    it('wires the Cancelar button to goBack', () => {
      create();
      const goBack = vi.spyOn(component, 'goBack').mockImplementation(() => undefined);
      const cancel = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
      ).find((b) => b.textContent?.includes('Cancelar'));

      cancel?.click();

      expect(goBack).toHaveBeenCalled();
    });
  });

  describe('sending without internet', () => {
    const fill = (): void => {
      fixture = TestBed.createComponent(CardTerritoryComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      component.formCard().patchValue({ driver: 'Test', start: '2023-01-01', end: '2023-01-02' });
    };
    let online: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      mockActivatedRoute.snapshot.queryParams = { departureId: 'dep-1', weekId: '2026-11-23' };
      mockTerritoryDataService.markDepartureAsReceived = vi.fn().mockResolvedValue(undefined);
      online = vi.spyOn(navigator, 'onLine', 'get');
    });

    afterEach(() => {
      online.mockRestore();
      mockActivatedRoute.snapshot.queryParams = {};
    });

    it('with internet: waits for the server, marks the departure received and shows the normal message', async () => {
      online.mockReturnValue(true);
      fill();
      const modal = vi.spyOn(component, 'openModal').mockImplementation(() => {});

      await component.submitForm();

      expect(mockTerritoryDataService.markDepartureAsReceived).toHaveBeenCalledWith(
        '2026-11-23',
        'dep-1',
      );
      expect(modal).toHaveBeenCalledWith(false);
      expect(mockSpinnerService.cerrarSpinner).toHaveBeenCalled();
    });

    it('without internet: never hangs, keeps the receipt for later and says it will be sent', async () => {
      online.mockReturnValue(false);
      mockTerritoryDataService.sendRevisionCardTerritorie = vi.fn(
        () => new Promise(() => undefined),
      );
      fill();
      const modal = vi.spyOn(component, 'openModal').mockImplementation(() => {});

      await component.submitForm();

      expect(mockTerritoryDataService.sendRevisionCardTerritorie).toHaveBeenCalled();
      expect(mockTerritoryDataService.markDepartureAsReceived).not.toHaveBeenCalled();
      expect(TestBed.inject(PendingReceiptsService).pending()).toContainEqual({
        weekId: '2026-11-23',
        departureId: 'dep-1',
      });
      expect(mockSpinnerService.cerrarSpinner).toHaveBeenCalled();
      expect(modal).toHaveBeenCalledWith(true);
    });
  });

  describe('which map is shown', () => {
    let online: ReturnType<typeof vi.spyOn>;
    const create = (): void => {
      mockActivatedRoute.snapshot.params = { collection: 'TerritorioW-1' };
      fixture = TestBed.createComponent(CardTerritoryComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };
    const has = (selector: string): boolean =>
      !!(fixture.nativeElement as HTMLElement).querySelector(selector);

    beforeEach(() => {
      online = vi.spyOn(navigator, 'onLine', 'get');
      TestBed.inject(MapPreferenceService).set('auto');
    });
    afterEach(() => online.mockRestore());

    it('with internet shows the Google map', () => {
      mockNetworkService.isOnline = signal(true);
      create();

      expect(component.kmlUrl()).toBeTruthy();
      expect(has('app-territory-map')).toBe(true);
      expect(has('app-map-view')).toBe(false);
    });

    it('without internet shows the map saved on the phone', () => {
      mockNetworkService.isOnline = signal(false);
      create();

      expect(has('app-map-view')).toBe(true);
      expect(has('app-territory-map')).toBe(false);
    });

    it('lets the person force either map, whatever the connection', () => {
      mockNetworkService.isOnline = signal(true);
      create();

      TestBed.inject(MapPreferenceService).set('offline');
      fixture.detectChanges();
      expect(has('app-map-view')).toBe(true);

      TestBed.inject(MapPreferenceService).set('google');
      mockNetworkService.isOnline.set(false);
      fixture.detectChanges();
      expect(has('app-territory-map')).toBe(true);
    });

    it('offers the choice when the territory has a saved map', () => {
      mockNetworkService.isOnline = signal(true);
      create();
      const labels = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll(
          '[aria-labelledby="map-kind-label"] button',
        ),
      ).map((b) => b.textContent?.trim());

      expect(labels).toEqual(['Automático', 'Google', 'Guardado']);
    });
  });
});
