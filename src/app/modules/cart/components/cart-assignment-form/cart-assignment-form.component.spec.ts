import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { CartData } from '@core/models/Cart';
import { CartDataService } from '@core/services/cart-data.service';
import { CartAssignmentFormComponent } from './cart-assignment-form.component';

const entry = (date: string): CartData => ({
  assignment: 'Ana y José',
  date,
  schedule: '10:00',
  location: { name: 'Plaza', linkMap: 'https://maps.google.com/?q=plaza' },
  color: 'primary',
});

describe('CartAssignmentFormComponent', () => {
  const putCartAssignment = vi.fn().mockResolvedValue(undefined);
  const open = vi.fn();
  let fixture: ComponentFixture<CartAssignmentFormComponent>;

  const render = (cart: CartData[]): HTMLElement => {
    TestBed.configureTestingModule({
      imports: [CartAssignmentFormComponent],
      providers: [
        {
          provide: CartDataService,
          useValue: {
            getLocations: () =>
              of({ locations: [{ name: 'Plaza', linkMap: 'https://maps.google.com/?q=plaza' }] }),
            putCartAssignment,
          },
        },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    fixture = TestBed.createComponent(CartAssignmentFormComponent);
    fixture.componentRef.setInput('cartData', cart);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const days = (): string[] =>
    fixture.componentInstance.cartFormArray.controls.map((c) => c.get('date')?.value as string);

  beforeEach(() => vi.clearAllMocks());

  it('asks for a day of the week, Monday to Sunday, not a date', () => {
    const element = render([entry('Lunes')]);
    const select = element.querySelector('select[aria-label="Día"]') as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.textContent?.trim());

    expect(element.querySelector('input[type="date"]')).toBeNull();
    expect(options).toEqual([
      'Elegí un día',
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo',
    ]);
  });

  it('shows what is saved as a date or as a name as its day, and leaves anything else empty', () => {
    render([entry('2026-11-28'), entry('sábado'), entry('Miércoles'), entry('')]);

    expect(days()).toEqual(['Sábado', 'Sábado', 'Miércoles', '']);
  });

  it('saves the day of the week and says it updated the cart program', async () => {
    render([entry('2026-11-28')]);

    fixture.componentInstance.submitForm();
    await Promise.resolve();

    const saved = putCartAssignment.mock.calls[0][0] as { cart: CartData[] };
    expect(saved.cart[0].date).toBe('Sábado');
    expect(saved.cart[0].location.linkMap).toContain('maps.google.com');
    expect(open).toHaveBeenCalledWith(
      '¡Programa del carrito actualizado! 😉',
      'ok',
      expect.anything(),
    );
  });

  it('does not save while a day is missing', () => {
    render([entry('')]);

    fixture.componentInstance.submitForm();

    expect(putCartAssignment).not.toHaveBeenCalled();
  });
});
