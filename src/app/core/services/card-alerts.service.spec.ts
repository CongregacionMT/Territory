import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Departure, WeeklyDeparture } from '@core/models/Departures';
import { AuthService } from './auth.service';
import { CardAlertsService } from './card-alerts.service';
import { DeparturesStoreService } from './departures-store.service';
import { PendingReceipt, PendingReceiptsService } from './pending-receipts.service';

const departure = (
  departureId: string,
  date: string,
  extra: Partial<Departure> = {},
): Departure => ({
  departureId,
  date,
  driver: 'Lucía',
  location: 'wheelwright',
  territory: ['4'],
  maps: '',
  point: 'Salón',
  schedule: '9:30',
  color: 'primary',
  group: 0,
  ...extra,
});

describe('CardAlertsService', () => {
  const isDriver = signal(true);
  const isAdmin = signal(false);
  const history = signal<WeeklyDeparture[]>([]);
  const receipts = signal<PendingReceipt[]>([]);
  const connect = vi.fn();

  const ids = (departures: Departure[]): (string | undefined)[] => {
    history.set([{ weekId: 'w', departure: departures }]);
    return TestBed.inject(CardAlertsService)
      .alerts()
      .map((a) => a.departure.departureId);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T12:00:00'));
    isDriver.set(true);
    isAdmin.set(false);
    receipts.set([]);
    connect.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isDriver, isAdmin, driverName: signal('lucia') } },
        { provide: DeparturesStoreService, useValue: { weeklyHistory: history, connect } },
        { provide: PendingReceiptsService, useValue: { pending: receipts } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('asks for delayed cards and for today once its time arrived, oldest first', () => {
    expect(
      ids([
        departure('today', '2026-11-27'),
        departure('tonight', '2026-11-27', { schedule: '18:00' }),
        departure('tomorrow', '2026-11-28'),
        departure('late', '2026-11-25'),
      ]),
    ).toEqual(['late', 'today']);
    expect(TestBed.inject(CardAlertsService).delayed()[0].daysDelayed).toBe(2);
  });

  it('adds the card of today when its time arrives while the app is open', () => {
    expect(ids([departure('tonight', '2026-11-27', { schedule: '18:00' })])).toEqual([]);

    vi.advanceTimersByTime(7 * 60 * 60 * 1000);

    expect(TestBed.inject(CardAlertsService).alerts()).toHaveLength(1);
  });

  it('ignores sent, canceled, very old, other drivers and events', () => {
    expect(
      ids([
        departure('sent', '2026-11-25', { cardStatus: 'received' }),
        departure('canceled', '2026-11-25', { cardStatus: 'canceled' }),
        departure('old', '2026-11-01'),
        departure('other', '2026-11-25', { driver: 'Marcos' }),
        departure('event', '2026-11-25', { isEvent: true }),
        departure('pair', '2026-11-25', { driver: 'Marcos y Lucía' }),
      ]),
    ).toEqual(['pair']);
  });

  it('does not ask again for a card waiting on the phone for internet', () => {
    receipts.set([{ weekId: 'w', departureId: 'late' }]);

    expect(ids([departure('late', '2026-11-25')])).toEqual([]);
  });

  it('shows nothing and reads nothing for a visitor', () => {
    isDriver.set(false);

    expect(ids([departure('late', '2026-11-25')])).toEqual([]);
    TestBed.tick();
    expect(connect).not.toHaveBeenCalled();
  });

  describe('every driver, for admins', () => {
    const team = (departures: Departure[]): (string | undefined)[] => {
      history.set([{ weekId: 'w', departure: departures }]);
      return TestBed.inject(CardAlertsService)
        .teamDelayed()
        .map((a) => a.departure.departureId);
    };
    const all = [
      departure('mine', '2026-11-25'),
      departure('marcos', '2026-11-24', { driver: 'Marcos' }),
      departure('today', '2026-11-27', { driver: 'Marcos' }),
      departure('sent', '2026-11-25', { driver: 'Marcos', cardStatus: 'received' }),
      departure('event', '2026-11-25', { isEvent: true }),
      departure('no-driver', '2026-11-25', { driver: '' }),
    ];

    it('lists only the delayed cards of any driver', () => {
      isAdmin.set(true);

      expect(team(all)).toEqual(['mine', 'marcos']);
    });

    it('is empty for someone who is not an admin', () => {
      expect(team(all)).toEqual([]);
    });
  });
});
