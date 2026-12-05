import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CartDataArray } from '@core/models/Cart';
import { AuthService } from '@core/services/auth.service';
import { CartDataService } from '@core/services/cart-data.service';
import { CartPageComponent } from './cart-page.component';

describe('CartPageComponent', () => {
  let fixture: ComponentFixture<CartPageComponent>;

  const render = (cart: CartDataArray['cart'], admin = false): HTMLElement => {
    if (admin) localStorage.setItem('tokenAdmin', 'x');
    TestBed.configureTestingModule({
      imports: [CartPageComponent],
      providers: [
        { provide: CartDataService, useValue: { getCartAssignment: () => of({ cart }) } },
        { provide: AuthService, useValue: { driverName: signal('') } },
      ],
    });
    fixture = TestBed.createComponent(CartPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  afterEach(() => localStorage.clear());

  it('should create', () => {
    expect(render([])).toBeTruthy();
  });

  it('keeps its original title and no shopping icon', () => {
    const element = render([]);

    expect(element.querySelector('h1')?.textContent).toContain('Programa del carrito');
    expect(element.innerHTML).not.toContain('M6 2 3 6v14'); // the old shopping bag icon
  });

  it('tells a visitor to come back later when nothing is scheduled', () => {
    const element = render([]);

    expect(element.textContent).toContain('Todavía no se publicó el programa del carrito');
    expect(element.querySelector('a[href$="editar"]')).toBeNull();
  });

  it('offers an admin to create the schedule when nothing is scheduled', () => {
    const element = render([], true);

    expect(element.textContent).toContain('Crear arreglos');
  });

  it('lists the scheduled days and lets an admin edit them', () => {
    const element = render(
      [
        {
          assignment: 'Ana y José',
          location: { name: 'Plaza San Martín', linkMap: '' },
          date: 'Lunes',
          schedule: '10:00',
          color: 'primary',
        },
      ],
      true,
    );

    expect(element.textContent).toContain('Plaza San Martín');
    expect(element.textContent).toContain('Editar asignaciones');
  });
});
