import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Departure, WeeklyDeparture } from '@core/models/Departures';
import { User } from '@core/models/User';
import { AuthService } from '@core/services/auth.service';
import { DialogService } from '@core/services/dialog.service';
import { SpinnerService } from '@core/services/spinner.service';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { todayIsoDate } from '../../../../shared/utils/day-card.utils';
import { DriverDashboardPageComponent } from './driver-dashboard-page.component';

const isoDay = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return todayIsoDate(date);
};

const departure = (overrides: Partial<Departure>): Departure => ({
  departureId: `d${overrides.date}${overrides.driver}`,
  driver: 'Lucía',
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

describe('DriverDashboardPageComponent', () => {
  const isAdmin = signal(false);
  const markCanceled = vi.fn().mockResolvedValue(undefined);
  const markReceived = vi.fn().mockResolvedValue(undefined);
  const confirmDialog = vi.fn();
  let fixture: ComponentFixture<DriverDashboardPageComponent>;
  let component: DriverDashboardPageComponent;

  const setup = (departures: Departure[], admin = false, users: User[] = []): HTMLElement => {
    isAdmin.set(admin);
    const weeks: WeeklyDeparture[] = [{ weekId: '2026-11-23', departure: departures }];
    TestBed.configureTestingModule({
      imports: [DriverDashboardPageComponent],
      providers: [
        {
          provide: TerritoryDataService,
          useValue: {
            getWeeklyDepartures: () => of(weeks),
            getUsers: () => of(users),
            markDepartureAsCanceled: markCanceled,
            markDepartureAsReceived: markReceived,
          },
        },
        { provide: AuthService, useValue: { driverName: signal('lucía'), isAdmin } },
        { provide: SpinnerService, useValue: { cargarSpinner: vi.fn(), cerrarSpinner: vi.fn() } },
      ],
    }).overrideComponent(DriverDashboardPageComponent, {
      set: { providers: [{ provide: DialogService, useValue: { confirmDialog } }] },
    });
    fixture = TestBed.createComponent(DriverDashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const tabs = (el: HTMLElement): string[] =>
    Array.from(el.querySelectorAll('[role="tab"]')).map((t) => (t.textContent ?? '').trim());

  beforeEach(() => {
    vi.clearAllMocks();
    confirmDialog.mockReturnValue(of(true));
  });

  it('keeps only my departures, delayed first, and drops the very old ones', () => {
    setup([
      departure({ date: isoDay(2), departureId: 'future' }),
      departure({ date: isoDay(-3), departureId: 'late' }),
      departure({ date: isoDay(-20), departureId: 'ancient' }),
      departure({ date: isoDay(1), driver: 'Marcos', departureId: 'other' }),
    ]);

    const ids = component.pendingCards().map((c) => c.departure.departureId);

    expect(ids).toEqual(['late']);
    expect(component.upcomingCards().map((c) => c.departure.departureId)).toEqual(['future']);
    expect(component.pendingCards()[0].status).toBe('delayed');
    expect(component.pendingCards()[0].daysDelayed).toBe(3);
  });

  it('moves received and canceled departures to the history', () => {
    setup([
      departure({ date: isoDay(-1), cardStatus: 'received', departureId: 'sent' }),
      departure({ date: isoDay(-2), cardStatus: 'canceled', departureId: 'skipped' }),
      departure({ date: isoDay(1), departureId: 'open' }),
    ]);

    expect(component.historyCards()).toHaveLength(2);
    expect(component.upcomingCards().map((c) => c.departure.departureId)).toEqual(['open']);
  });

  describe('to send and upcoming', () => {
    const headings = (el: HTMLElement): string[] =>
      Array.from(el.querySelectorAll('h2')).map((h) => (h.textContent ?? '').trim());

    it('does not ask for the card of a departure that has not happened', () => {
      const el = setup([departure({ date: isoDay(1) })]);

      expect(headings(el)).toEqual(['¡Todo al día!', 'Próximas']);
      expect(el.textContent).toContain('Mañana · ');
      expect(el.textContent).toContain('Territorio 4');
      expect(el.textContent).not.toContain('Enviar tarjeta');
      expect(el.textContent).not.toContain('No se hizo');
    });

    it("offers to send today's card, with the day number", () => {
      const el = setup([departure({ date: isoDay(0) })]);

      expect(headings(el)).toEqual(['Para enviar']);
      expect(el.textContent).toContain('Hoy · ');
      expect(el.textContent).toContain(`${new Date().getDate()} · 9:30 hs`);
      expect(el.textContent).toContain('Enviar tarjeta');
    });

    it('lists upcoming departures soonest first', () => {
      setup([
        departure({ date: isoDay(3), departureId: 'later' }),
        departure({ date: isoDay(1), schedule: '18:00', departureId: 'afternoon' }),
        departure({ date: isoDay(1), schedule: '9:30', departureId: 'morning' }),
      ]);

      expect(component.upcomingCards().map((c) => c.departure.departureId)).toEqual([
        'morning',
        'afternoon',
        'later',
      ]);
    });
  });

  describe('admin brought by the delayed badge', () => {
    it('opens Control when the delayed cards are only from other drivers', () => {
      setup([departure({ date: isoDay(-2), driver: 'Marcos', departureId: 'm1' })], true);
      TestBed.tick();

      expect(component.section()).toBe('control');
    });

    it('stays on Pendientes when the admin has own cards to send', () => {
      setup(
        [
          departure({ date: isoDay(-2), driver: 'Marcos', departureId: 'm1' }),
          departure({ date: isoDay(0), departureId: 'own' }),
        ],
        true,
      );
      TestBed.tick();

      expect(component.section()).toBe('pending');
    });

    it('never moves away from a tab the person picked', () => {
      setup([departure({ date: isoDay(-2), driver: 'Marcos', departureId: 'm1' })], true);
      component.selectSection('history');
      TestBed.tick();

      expect(component.section()).toBe('history');
    });
  });

  describe('sections', () => {
    it('offers Pendientes and Historial to a driver, counting only cards to send', () => {
      const el = setup([
        departure({ date: isoDay(0), departureId: 'today' }),
        departure({ date: isoDay(1), departureId: 'tomorrow' }),
      ]);

      expect(tabs(el)).toEqual(['Pendientes · 1', 'Historial']);
    });

    it('adds Control for an admin and lists every driver there', () => {
      const el = setup(
        [
          departure({ date: isoDay(-2), driver: 'Marcos', departureId: 'm1' }),
          departure({ date: isoDay(0), departureId: 'l1' }),
        ],
        true,
      );
      expect(tabs(el).map((t) => t.replace(/\s+/g, ' '))).toEqual([
        'Pendientes · 1',
        'Historial',
        'Control 1 atrasadas',
      ]);
      expect(component.delayedOfAllDrivers()).toBe(1);

      component.section.set('control');
      fixture.detectChanges();

      expect(el.textContent).toContain('Marcos');
      expect(el.textContent).toContain('1 atrasadas');
    });

    it('renders a WhatsApp reminder link in Control when the driver has a phone number', () => {
      const el = setup(
        [
          departure({
            date: isoDay(-2),
            driver: 'Marcos Gómez',
            departureId: 'm1',
            territory: ['17'],
          }),
        ],
        true,
        [{ user: 'mgomez', displayName: 'Marcos Gómez', phone: '+54 9 2473 555666' }],
      );

      component.section.set('control');
      fixture.detectChanges();

      const reminderLink = el.querySelector<HTMLAnchorElement>(
        'a[aria-label="Enviar recordatorio por WhatsApp a Marcos Gómez"]',
      );
      expect(reminderLink).not.toBeNull();
      expect(reminderLink?.href).toContain('https://wa.me/5492473555666?text=');
      const decoded = decodeURIComponent(reminderLink?.href.split('?text=')[1] ?? '');
      expect(decoded).toContain('Hola Marcos, buen día.');
      expect(decoded).not.toContain('Gómez');
      expect(decoded).toContain('/territorios/TerritorioW-17?departureId=m1&weekId=2026-11-23');
    });

    it('shows the "all up to date" message when nothing is pending', () => {
      const el = setup([]);

      expect(el.textContent).toContain('¡Todo al día!');
    });
  });

  describe('confirmations', () => {
    const card = (): ReturnType<DriverDashboardPageComponent['pendingCards']>[number] =>
      component.pendingCards()[0];

    it('asks with a dialog, not the browser confirm, and cancels only when accepted', async () => {
      const nativeConfirm = vi.spyOn(globalThis, 'confirm');
      setup([departure({ date: isoDay(0), departureId: 'x' })]);

      await component.markAsCanceled(card());

      expect(nativeConfirm).not.toHaveBeenCalled();
      expect(confirmDialog).toHaveBeenCalledWith(expect.stringContaining('no realizada'), true, {
        title: 'Confirmar',
        confirmLabel: 'Sí, no se hizo',
      });
      expect(markCanceled).toHaveBeenCalledWith('2026-11-23', 'x');
    });

    it('does nothing when the person declines', async () => {
      confirmDialog.mockReturnValue(of(false));
      setup([departure({ date: isoDay(0), departureId: 'x' })]);

      await component.markAsCanceled(card());
      await component.markAsReceived(card());

      expect(markCanceled).not.toHaveBeenCalled();
      expect(markReceived).not.toHaveBeenCalled();
    });

    it('treats closing the dialog without an answer as a no', async () => {
      confirmDialog.mockReturnValue(of(undefined));
      setup([departure({ date: isoDay(0), departureId: 'x' })]);

      await component.markAsReceived(card());

      expect(markReceived).not.toHaveBeenCalled();
    });
  });
});
