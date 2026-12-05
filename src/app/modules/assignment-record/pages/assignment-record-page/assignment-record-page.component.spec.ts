import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AssignmentRecordPageComponent } from './assignment-record-page.component';
import { Card } from '@core/models/Card';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { CardService } from '@core/services/card.service';
import { SpinnerService } from '@core/services/spinner.service';
import { ReactiveFormsModule } from '@angular/forms';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';

describe('AssignmentRecordPageComponent', () => {
  let component: AssignmentRecordPageComponent;
  let fixture: ComponentFixture<AssignmentRecordPageComponent>;
  let mockTerritoryDataService: Record<string, unknown>;
  let mockCardService: Record<string, unknown>;
  let mockSpinnerService: Record<string, unknown>;

  beforeEach(async () => {
    mockTerritoryDataService = {
      getCardAssigned: vi.fn().mockReturnValue(of([{ id: '1', territory: '1' }])),
      getRevisionCardTerritorie: vi.fn().mockReturnValue(
        of([
          { id: 'done', driver: 'Ana', numberTerritory: '3', revisionComplete: true },
          { id: 'todo', driver: 'Luis', numberTerritory: '5' },
        ]),
      ),
      getMaps: vi
        .fn()
        .mockReturnValue(of([{ maps: [{ name: 'urbano', link: 'wheelwright', src: 'a.svg' }] }])),
      getNumberTerritory: vi
        .fn()
        .mockReturnValue(of([{ wheelwright: [{ territorio: 1 }], rural: [{ territorio: 1 }] }])),
      postCardAssigned: vi.fn().mockResolvedValue(true),
      deleteCardAssigned: vi.fn().mockResolvedValue(true),
      deleteCardTerritorie: vi.fn().mockResolvedValue(true),
    };

    mockCardService = {
      goRevisionCard: vi.fn(),
    };

    mockSpinnerService = {
      cargarSpinner: vi.fn(),
      cerrarSpinner: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AssignmentRecordPageComponent, ReactiveFormsModule],
      providers: [
        provideRouter([]),
        { provide: TerritoryDataService, useValue: mockTerritoryDataService },
        { provide: CardService, useValue: mockCardService },
        { provide: SpinnerService, useValue: mockSpinnerService },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    sessionStorage.clear();
    fixture = TestBed.createComponent(AssignmentRecordPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize data on create', () => {
    expect(mockSpinnerService['cargarSpinner']).toHaveBeenCalled();
    expect(mockTerritoryDataService['getCardAssigned']).toHaveBeenCalled();
    expect(mockTerritoryDataService['getRevisionCardTerritorie']).toHaveBeenCalled();
    expect(component.allCardsAssigned()).toHaveLength(1);
    expect(component.allCardsReceived()).toHaveLength(2);
  });

  it('should initialize form location and populate available territories on load', () => {
    expect(component.formCard().get('location')?.value).toBe(component.congregationName);
    expect(component.availableTerritoryNumbers()).toEqual([{ territorio: 1 }]);
    expect(component.formCard().get('territory')?.value).toBe(1);
  });

  it('should resolve territories when congregationName differs from congregationKey', () => {
    component.congregationName = 'Maria Teresa';
    component.congregationKey = 'mariaTeresa';
    component.territoryNumberOfLocalStorage.set({
      mariaTeresa: [{ collection: 'TerritorioMT1', territorio: 10 }],
      rural: [{ collection: 'TerritorioR1', territorio: 20 }],
    });
    component.formCard().get('location')?.setValue('Maria Teresa');

    component.updateAvailableTerritories();

    expect(component.availableTerritoryNumbers()).toEqual([
      { collection: 'TerritorioMT1', territorio: 10 },
    ]);
    expect(component.formCard().get('territory')?.value).toBe(10);

    component.formCard().get('location')?.setValue('Rural');
    component.onLocationChange();

    expect(component.availableTerritoryNumbers()).toEqual([
      { collection: 'TerritorioR1', territorio: 20 },
    ]);
    expect(component.formCard().get('territory')?.value).toBe(20);
  });

  it('should get maps from session storage if exists', () => {
    sessionStorage.setItem('territorioMaps', JSON.stringify([{ name: 'test' }]));
    vi.clearAllMocks();
    component.ngOnInit();
    expect(component.territorioMaps()).toHaveLength(1);
    expect(mockTerritoryDataService['getMaps']).not.toHaveBeenCalled();
  });

  it('should check if date is overdue', () => {
    const pastDate = new Date();
    pastDate.setMonth(pastDate.getMonth() - 5);
    expect(component.isOverdue(pastDate)).toBe(true);

    const withinLoanPeriod = new Date();
    withinLoanPeriod.setMonth(withinLoanPeriod.getMonth() - 3);
    expect(component.isOverdue(withinLoanPeriod)).toBe(false);

    const futureDate = new Date();
    expect(component.isOverdue(futureDate)).toBe(false);
  });

  it('should calculate the return date 4 months after the assigned date', () => {
    expect(component.getReturnDate(new Date(2026, 0, 15, 12))).toEqual(new Date(2026, 4, 15, 12));
    expect(component.getReturnDate(new Date(2026, 9, 31, 12))).toEqual(new Date(2027, 1, 28, 12));
  });

  it('should post card assigned', async () => {
    component.formCard().patchValue({
      location: 'Wheelwright',
      publisher: 'John Doe',
      territory: 1,
      date: new Date().toISOString(),
    });

    await component.postCardAssigned();

    expect(mockTerritoryDataService['postCardAssigned']).toHaveBeenCalled();
    expect(component.isCreationModalOpen()).toBe(false);
  });

  it('should confirm delete and trigger deletion', () => {
    const card = { id: '1', territory: '1' } as unknown as Card;
    component.cardConfirmationDelete(card);
    expect(component.cardConfirmation()).toEqual(card);

    component.cardDelete();
    expect(mockTerritoryDataService['deleteCardTerritorie']).toHaveBeenCalledWith(card);
    expect(component.cardConfirmation()).toBeNull();
  });

  describe('layout', () => {
    const element = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const sectionTitles = (): string[] =>
      Array.from(element().querySelectorAll('h1, h2')).map((h) => (h.textContent ?? '').trim());

    it('opens with the register of each locality, then the cards to review', () => {
      expect(sectionTitles()).toEqual([
        'Registro de territorios',
        'Registro por localidad',
        'Tarjetas por revisar',
        'Territorios personales',
      ]);
    });

    it('counts the cards not reviewed and lists them first', () => {
      expect(component.pendingReviewCount()).toBe(1);
      expect(element().textContent).toContain('1 sin revisar');
      expect(component.cardsToReview().map((c) => c.id)).toEqual(['todo', 'done']);
    });

    it('shows each card to review as one compact row', () => {
      const rows = Array.from(element().querySelectorAll('.review-card'));

      expect(
        rows.map((r) => r.querySelector('button')?.textContent?.replace(/\s+/g, ' ').trim()),
      ).toEqual([
        expect.stringContaining('Territorio 5 · Luis'),
        expect.stringContaining('Territorio 3 · Ana'),
      ]);
      expect(rows[0].textContent).toContain('Sin revisar');
      expect(rows[1].textContent).toContain('Revisada');
    });

    it('links each locality with its name', () => {
      const link = element().querySelector('section[aria-labelledby="localities-title"] a');

      expect(link?.textContent).toContain('Wheelwright');
      expect(link?.textContent).toContain('Registro completo y PDF');
      expect(link?.getAttribute('href')).toBe('/wheelwright');
    });
  });
});
