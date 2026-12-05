import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Departure } from '@core/models/Departures';
import { AuthService } from '@core/services/auth.service';
import { DeparturesCardsComponent } from './departures-cards.component';

const isoDay = (offsetDays: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

const departure = (overrides: Partial<Departure>): Departure => ({
  departureId: `d-${overrides.date ?? 'x'}`,
  driver: 'Marcos',
  location: 'wheelwright',
  territory: ['4'],
  date: isoDay(1),
  maps: '',
  point: 'Salón del Reino',
  schedule: '9:30',
  color: 'primary',
  group: 0,
  ...overrides,
});

describe('DeparturesCardsComponent', () => {
  const driverName = signal('');
  let component: DeparturesCardsComponent;
  let fixture: ComponentFixture<DeparturesCardsComponent>;

  const render = (departures: Departure[]): HTMLElement => {
    fixture.componentRef.setInput('departures', departures);
    fixture.componentRef.setInput('weekId', '2026-11-23');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(async () => {
    driverName.set('');
    await TestBed.configureTestingModule({
      imports: [DeparturesCardsComponent],
      providers: [{ provide: AuthService, useValue: { driverName, isDriver: signal(false) } }],
    }).compileComponents();

    fixture = TestBed.createComponent(DeparturesCardsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('header colors', () => {
    it('uses dark text on amber so it stays readable', () => {
      expect(component.getHeaderClasses('warning')).toContain('text-slate-900');
    });

    it('keeps the six colors the admin can choose, with white text on the rest', () => {
      for (const color of ['primary', 'success', 'danger', 'info', 'secondary']) {
        expect(component.getHeaderClasses(color)).toContain('text-white');
      }
    });

    it('falls back to a neutral color for an unknown value', () => {
      expect(component.getHeaderClasses('violeta')).toBe('bg-slate-600 text-white');
    });
  });

  describe('Tu salida', () => {
    it('recognizes the driver ignoring case and accents, also in a pair', () => {
      driverName.set('lucía');

      expect(component.isMine(departure({ driver: 'Lucia' }))).toBe(true);
      expect(component.isMine(departure({ driver: 'Marcos y Lucía' }))).toBe(true);
    });

    it('does not match somebody else, an empty name or an event', () => {
      driverName.set('lucía');
      expect(component.isMine(departure({ driver: 'Marcos' }))).toBe(false);
      expect(component.isMine(departure({ driver: 'Lucía', isEvent: true }))).toBe(false);

      driverName.set('');
      expect(component.isMine(departure({ driver: 'Lucía' }))).toBe(false);
    });
  });

  describe('days that already passed', () => {
    it('folds them into one button and opens them all on demand', () => {
      const element = render([
        departure({ date: isoDay(-3), departureId: 'p1' }),
        departure({ date: isoDay(-2), departureId: 'p2' }),
        departure({ date: isoDay(2), departureId: 'f1' }),
      ]);
      const toggle = element.querySelector('button[aria-expanded]') as HTMLButtonElement;

      expect(toggle.textContent).toContain('Ver las 2 salidas que ya pasaron');
      expect(element.querySelectorAll('article')).toHaveLength(1);

      toggle.click();
      fixture.detectChanges();

      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(toggle.textContent).toContain('Ocultar');
      expect(element.querySelectorAll('article')).toHaveLength(3);
    });

    it('uses the singular for one past departure and shows no button without any', () => {
      expect(render([departure({ date: isoDay(-1) })]).textContent).toContain(
        'Ver la salida que ya pasó',
      );
      expect(
        render([departure({ date: isoDay(1) })]).querySelector('button[aria-expanded]'),
      ).toBeNull();
    });
  });

  describe('day titles', () => {
    it('says "Hoy" and "Mañana" so nobody has to work out the date', () => {
      const element = render([
        departure({ date: isoDay(0), departureId: 'today' }),
        departure({ date: isoDay(1), departureId: 'tomorrow' }),
        departure({ date: isoDay(3), departureId: 'later' }),
      ]);
      const titles = Array.from(element.querySelectorAll('article h3')).map((h) =>
        (h.textContent ?? '').trim(),
      );

      expect(titles[0]).toMatch(/^Hoy · /);
      expect(titles[1]).toMatch(/^Mañana · /);
      expect(titles[2]).not.toMatch(/Hoy|Mañana/);
    });
  });

  it('shows the meeting point first and a labeled calendar button', () => {
    const element = render([departure({ date: isoDay(1) })]);
    const labels = Array.from(element.querySelectorAll('article .text-sm.font-semibold')).map((l) =>
      (l.textContent ?? '').trim(),
    );

    expect(labels[0]).toBe('Punto de encuentro');
    expect(element.textContent).toContain('Agendar en mi calendario');
  });

  it('keeps the Google Maps logo on the "Ver en mapa" link', () => {
    const element = render([departure({ maps: 'https://maps.google.com/?q=x' })]);
    const link = element.querySelector('a[href^="https://maps.google.com"]') as HTMLAnchorElement;

    expect(link.textContent).toContain('Ver en mapa');
    expect(link.querySelector('img[src*="logos-google-maps"]')).not.toBeNull();
  });

  describe('highlighted departure', () => {
    const badges = (element: HTMLElement): string[] =>
      Array.from(element.querySelectorAll('article span.absolute')).map((b) =>
        (b.textContent ?? '').trim(),
      );

    it('marks today with HOY and a ring, keeping the admin color on the header', () => {
      const element = render([departure({ date: isoDay(0), color: 'warning' })]);
      const card = element.querySelector('article') as HTMLElement;

      expect(badges(element)).toEqual(['HOY']);
      expect(card.className).toContain('ring-primary');
      expect(card.className).toContain('is-focus');
      expect(card.querySelector('.bg-amber-400')).not.toBeNull();
    });

    it('marks the next departure as PRÓXIMA when there is none today', () => {
      const element = render([
        departure({ date: isoDay(-1), departureId: 'past' }),
        departure({ date: isoDay(2), departureId: 'next' }),
        departure({ date: isoDay(4), departureId: 'later' }),
      ]);

      expect(badges(element)).toEqual(['PRÓXIMA']);
      expect(element.querySelectorAll('.is-focus')).toHaveLength(1);
    });
  });

  it('marks general departures as "Todos los grupos" on a group page only', () => {
    fixture.componentRef.setInput('group', 1);
    const element = render([
      departure({ date: isoDay(1), group: 0, departureId: 'general' }),
      departure({ date: isoDay(2), group: 1, departureId: 'own' }),
    ]);
    const cards = Array.from(element.querySelectorAll('article'));

    expect(cards[0].textContent).toContain('Todos los grupos');
    expect(cards[1].textContent).not.toContain('Todos los grupos');

    fixture.componentRef.setInput('group', 0);
    fixture.detectChanges();
    expect(element.textContent).not.toContain('Todos los grupos');
  });

  it('only shows the departures of the page group and the general ones', () => {
    const element = render([
      departure({ date: isoDay(1), group: 2, departureId: 'other-group' }),
      departure({ date: isoDay(2), group: 0, departureId: 'general' }),
    ]);

    // The test route has no group number, so it is the general page (group 0).
    expect(element.querySelectorAll('article')).toHaveLength(1);
  });
});
