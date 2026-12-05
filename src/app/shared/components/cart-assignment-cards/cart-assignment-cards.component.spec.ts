import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CartData } from '@core/models/Cart';
import { AuthService } from '@core/services/auth.service';
import { todayIsoDate } from '../../utils/day-card.utils';
import { CartAssignmentCardsComponent } from './cart-assignment-cards.component';

const isoDay = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return todayIsoDate(date);
};

const cart = (overrides: Partial<CartData>): CartData => ({
  assignment: 'Ana y José',
  location: { name: 'Plaza San Martín', linkMap: '' },
  date: isoDay(1),
  schedule: '10:00',
  color: 'primary',
  ...overrides,
});

describe('CartAssignmentCardsComponent', () => {
  const driverName = signal('');
  let component: CartAssignmentCardsComponent;
  let fixture: ComponentFixture<CartAssignmentCardsComponent>;

  const render = (items: CartData[]): HTMLElement => {
    fixture.componentRef.setInput('cartData', items);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    driverName.set('');
    TestBed.configureTestingModule({
      imports: [CartAssignmentCardsComponent],
      providers: [{ provide: AuthService, useValue: { driverName } }],
    });
    fixture = TestBed.createComponent(CartAssignmentCardsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('fixed weekly program', () => {
    const titles = (element: HTMLElement): string[] =>
      Array.from(element.querySelectorAll('article h3')).map((h) => (h.textContent ?? '').trim());

    it('shows only the day of the week, even for an old saved date', () => {
      const element = render([cart({ date: '2020-01-04' })]);

      expect(titles(element)).toEqual(['Sábado']);
    });

    it('always shows every day in full: nothing is "past" or folded', () => {
      const element = render([
        cart({ date: isoDay(-30) }),
        cart({ date: isoDay(-2) }),
        cart({ date: isoDay(2) }),
      ]);

      expect(element.querySelectorAll('article')).toHaveLength(3);
      expect(element.querySelector('button')).toBeNull();
      expect(element.textContent).not.toContain('Ya pasó');
    });

    it('orders the days from Monday to Sunday and then by time', () => {
      const element = render([
        cart({ date: 'Domingo' }),
        cart({ date: '2026-11-25', schedule: '18:00' }),
        cart({ date: 'Miércoles', schedule: '9:30' }),
        cart({ date: '2026-12-07' }),
      ]);

      expect(titles(element)).toEqual(['Lunes', 'Miércoles', 'Miércoles', 'Domingo']);
      expect(element.querySelectorAll('article')[1].textContent).toContain('9:30 hs');
    });

    it('marks HOY on the same day of the week, whatever the saved date', () => {
      const element = render([cart({ date: isoDay(-14) }), cart({ date: isoDay(1) })]);
      const marked = Array.from(element.querySelectorAll('article.is-today'));

      expect(marked).toHaveLength(1);
      expect(marked[0].textContent).toContain('HOY');
    });
  });

  describe('Vos', () => {
    it('recognizes the logged-in person among the publishers', () => {
      driverName.set('josé');

      expect(component.isMine(cart({ assignment: 'Ana y José' }))).toBe(true);
      expect(component.isMine(cart({ assignment: 'Marta y Lucía' }))).toBe(false);
    });

    it('never matches when nobody is logged in', () => {
      expect(component.isMine(cart({ assignment: 'Ana y José' }))).toBe(false);
    });
  });

  describe('today and colors', () => {
    it('marks today with the badge and a ring while keeping the admin color', () => {
      const element = render([cart({ date: isoDay(0), color: 'warning' })]);
      const card = element.querySelector('article') as HTMLElement;

      expect(element.textContent).toContain('HOY');
      expect(card.className).toContain('ring-primary');
      expect(card.querySelector('.bg-amber-400')).not.toBeNull();
    });

    it('keeps the Google Maps logo on the "Ver en mapa" link', () => {
      const element = render([
        cart({ location: { name: 'Plaza', linkMap: 'https://maps.google.com/?q=x' } }),
      ]);
      const link = element.querySelector('a[href^="https://maps.google.com"]') as HTMLElement;

      expect(link.querySelector('img[src*="logos-google-maps"]')).not.toBeNull();
    });
  });
});
