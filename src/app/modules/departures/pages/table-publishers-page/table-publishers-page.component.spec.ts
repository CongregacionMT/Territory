import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, vi } from 'vitest';
import { of } from 'rxjs';
import { Group } from '@core/models/Group';
import { SpinnerService } from '@core/services/spinner.service';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { TablePublishersPageComponent } from './table-publishers-page.component';

describe('TablePublishersPageComponent', () => {
  let fixture: ComponentFixture<TablePublishersPageComponent>;

  const render = (groups: Group[]): HTMLElement => {
    TestBed.configureTestingModule({
      imports: [TablePublishersPageComponent],
      providers: [
        { provide: TerritoryDataService, useValue: { getGroupList: () => of(groups) } },
        { provide: SpinnerService, useValue: { cargarSpinner: vi.fn(), cerrarSpinner: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(TablePublishersPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('should create', () => {
    expect(render([])).toBeTruthy();
  });

  it('lists each group with its publishers and their roles', () => {
    const el = render([
      {
        id: 'Grupo 1',
        publishers: [
          { name: 'Ramón', assignment: 'Superintendente' },
          { name: 'Ana', assignment: 'Auxiliar' },
          { name: 'Luis', assignment: '' },
        ],
      },
      { id: 'Grupo 2', publishers: [] },
    ] as unknown as Group[]);

    expect(el.textContent).toContain('Grupo 1');
    expect(el.textContent).toContain('3 publicadores');
    expect(el.textContent).toContain('Superintendente');
    expect(el.textContent).toContain('Auxiliar');
    expect(el.textContent).toContain('Sin publicadores');
  });

  it('explains there are no groups when none are registered', () => {
    expect(render([]).textContent).toContain('No hay grupos disponibles');
  });
});
