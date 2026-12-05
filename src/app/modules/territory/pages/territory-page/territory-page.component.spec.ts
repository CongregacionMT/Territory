import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TerritoryPageComponent } from './territory-page.component';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { SpinnerService } from '@core/services/spinner.service';
import { CardService } from '@core/services/card.service';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';

describe('TerritoryPageComponent', () => {
  let component: TerritoryPageComponent;
  let fixture: ComponentFixture<TerritoryPageComponent>;
  let mockTerritoryDataService: any;
  let mockSpinnerService: any;
  let mockCardService: any;

  beforeEach(async () => {
    mockTerritoryDataService = {
      getMaps: vi
        .fn()
        .mockReturnValue(of([{ maps: [{ mapSRC: 'src', mapName: 'name', link: 'link' }] }])),
      getNumberTerritory: vi.fn().mockReturnValue(of([])),
    };

    mockSpinnerService = {
      cargarSpinner: vi.fn(),
      cerrarSpinner: vi.fn(),
    };

    mockCardService = {};

    await TestBed.configureTestingModule({
      imports: [TerritoryPageComponent],
      providers: [
        provideRouter([]),
        { provide: TerritoryDataService, useValue: mockTerritoryDataService },
        { provide: SpinnerService, useValue: mockSpinnerService },
        { provide: CardService, useValue: mockCardService },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create', () => {
    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should set isAdmin if tokenAdmin is in localStorage', () => {
    localStorage.setItem('tokenAdmin', 'true');
    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.isAdmin()).toBe(true);
    expect(component.isDriver()).toBe(true); // admins can also act as drivers
  });

  it('should set isDriver if tokenConductor is in localStorage', () => {
    localStorage.setItem('tokenConductor', 'true');
    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.isDriver()).toBe(true);
    expect(component.isAdmin()).toBe(false);
  });

  it('should fetch maps if not in sessionStorage', () => {
    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(mockSpinnerService.cargarSpinner).toHaveBeenCalled();
    expect(mockTerritoryDataService.getMaps).toHaveBeenCalled();
    expect(component.territorioMaps()).toHaveLength(1);
    expect(mockSpinnerService.cerrarSpinner).toHaveBeenCalled();
    expect(sessionStorage.getItem('territorioMaps')).toBeTruthy();
  });

  it('should load maps from sessionStorage if available', () => {
    sessionStorage.setItem(
      'territorioMaps',
      JSON.stringify([{ name: 'Sesión', src: 'session', link: 'link' }]),
    );
    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(mockSpinnerService.cargarSpinner).not.toHaveBeenCalled();
    expect(mockTerritoryDataService.getMaps).not.toHaveBeenCalled();
    expect(component.territorioMaps()[0].src).toBe('session');
  });

  it('should group territories by locality on init', () => {
    mockTerritoryDataService.getNumberTerritory.mockReturnValue(
      of([
        { wheelwright: [{ collection: 'coll1', territorio: 1 }] },
        { rural: [{ collection: 'coll2', territorio: 2 }] },
      ]),
    );

    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    component.localities = [
      {
        name: 'Wheelwright',
        key: 'wheelwright',
        territoryPrefix: 'Territorio',
        storageKey: 'stat_ww',
        hasNumberedTerritories: true,
      },
      {
        name: 'Rural',
        key: 'rural',
        territoryPrefix: 'Rural',
        storageKey: 'stat_ru',
        hasNumberedTerritories: true,
      },
    ];

    fixture.detectChanges();

    expect(component.localitiesWithTerritories()).toHaveLength(2);
    expect(component.localitiesWithTerritories()[0].key).toBe('wheelwright');
    expect(component.localitiesWithTerritories()[0].territories).toHaveLength(1);
  });

  it('should filter out localities without territories', () => {
    mockTerritoryDataService.getNumberTerritory.mockReturnValue(of([{ wheelwright: [] }]));

    fixture = TestBed.createComponent(TerritoryPageComponent);
    component = fixture.componentInstance;
    component.localities = [
      {
        name: 'Wheelwright',
        key: 'wheelwright',
        territoryPrefix: 'Territorio',
        storageKey: 'stat_ww',
        hasNumberedTerritories: true,
      },
    ];

    fixture.detectChanges();

    expect(component.localitiesWithTerritories()).toHaveLength(0);
  });

  describe('list of numbers', () => {
    const localities = [
      {
        name: 'Wheelwright',
        key: 'wheelwright',
        territoryPrefix: 'T',
        storageKey: 'a',
        hasNumberedTerritories: true,
      },
      {
        name: 'Rural',
        key: 'rural',
        territoryPrefix: 'R',
        storageKey: 'b',
        hasNumberedTerritories: true,
      },
    ];

    const render = (): HTMLElement => {
      localStorage.setItem('tokenConductor', 'x');
      mockTerritoryDataService.getNumberTerritory.mockReturnValue(
        of([
          {
            wheelwright: [
              { collection: 'W-1', territorio: 1 },
              { collection: 'W-12', territorio: 12 },
              { collection: 'W-21', territorio: 21 },
            ],
            rural: [{ collection: 'R-3', territorio: 3 }],
          },
        ]),
      );
      fixture = TestBed.createComponent(TerritoryPageComponent);
      component = fixture.componentInstance;
      component.localities = localities;
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    const tiles = (el: HTMLElement): string[] =>
      Array.from(el.querySelectorAll('section[aria-label^="Territorios de"] a')).map((a) =>
        (a.textContent ?? '').trim(),
      );

    it('shows only the numbers, with no status text', () => {
      const el = render();

      expect(tiles(el)).toEqual(['1', '12', '21']);
      expect(el.textContent).not.toMatch(/Libre|En curso|Lista/);
    });

    it('switches locality from the tabs and clears the search', () => {
      const el = render();
      component.onSearch({ target: { value: '12' } } as unknown as Event);
      component.selectLocality('rural');
      fixture.detectChanges();

      expect(tiles(el)).toEqual(['3']);
      expect(component.query()).toBe('');
    });

    it('filters by the digits typed and ignores everything else', () => {
      const el = render();

      component.onSearch({ target: { value: 'n° 2' } } as unknown as Event);
      fixture.detectChanges();
      expect(tiles(el)).toEqual(['12', '21']);

      component.onSearch({ target: { value: '99' } } as unknown as Event);
      fixture.detectChanges();
      expect(tiles(el)).toEqual([]);
      expect(el.textContent).toContain('No hay un territorio con ese número en Wheelwright');
    });

    it('hides the numbers from a visitor but keeps the maps open to everyone', () => {
      localStorage.clear();
      sessionStorage.setItem(
        'territorioMaps',
        JSON.stringify([{ name: 'Wheelwright', src: 's', link: 'wheelwright' }]),
      );
      fixture = TestBed.createComponent(TerritoryPageComponent);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;

      expect(el.querySelector('section[aria-label^="Territorios de"]')).toBeNull();
      expect(el.querySelector('a[href="/wheelwright"]')?.textContent).toContain('Wheelwright');
    });
  });
});
