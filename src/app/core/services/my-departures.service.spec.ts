import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Departure } from '@core/models/Departures';
import { getMonday, getWeekId } from '@shared/utils/date-utils';
import { todayIsoDate } from '@shared/utils/day-card.utils';
import { AuthService } from './auth.service';
import { DeparturesStoreService } from './departures-store.service';
import { MyDeparturesService } from './my-departures.service';

const isoDay = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return todayIsoDate(date);
};

const departure = (o: Partial<Departure>): Departure => ({
  departureId: `${o.date}-${o.schedule}`,
  driver: 'Cristian Monzón',
  location: 'wheelwright',
  territory: ['N°1'],
  date: isoDay(1),
  maps: '',
  point: 'Paraguay y Rosario',
  schedule: '10:00',
  color: 'primary',
  group: 1,
  ...o,
});

describe('MyDeparturesService', () => {
  const isDriver = signal(true);
  const driverName = signal('cristian monzon');
  let weeks: Record<string, Departure[]>;

  const thisWeek = getWeekId(new Date());
  const nextMonday = getMonday(new Date());
  nextMonday.setDate(nextMonday.getDate() + 7);
  const nextWeek = getWeekId(nextMonday);

  const create = (): MyDeparturesService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isDriver, driverName } },
        {
          provide: DeparturesStoreService,
          useValue: { weekDepartures: (id: string) => signal(weeks[id]) },
        },
      ],
    });
    return TestBed.inject(MyDeparturesService);
  };

  beforeEach(() => {
    isDriver.set(true);
    driverName.set('cristian monzon');
    weeks = {};
  });

  it('finds my next departure, ignoring accents and case', () => {
    weeks[thisWeek] = [
      departure({ date: isoDay(0), schedule: '18:00', driver: 'Andres Maio' }),
      departure({}),
    ];

    expect(create().next()?.departure.date).toBe(isoDay(1));
    expect(create().next()?.weekId).toBe(thisWeek);
  });

  it('skips past days and events, and picks the earliest time', () => {
    weeks[thisWeek] = [
      departure({ date: isoDay(-1) }),
      departure({ date: isoDay(2), isEvent: true }),
      departure({ date: isoDay(2), schedule: '18:00' }),
      departure({ date: isoDay(2), schedule: '9:30' }),
    ];

    const next = create().next();
    expect(next?.departure.date).toBe(isoDay(2));
    expect(next?.departure.schedule).toBe('9:30');
  });

  it('looks into next week when nothing is left this week', () => {
    weeks[nextWeek] = [departure({ date: isoDay(8) })];

    expect(create().next()?.weekId).toBe(nextWeek);
  });

  it('is empty for visitors and drivers without departures', () => {
    weeks[thisWeek] = [departure({ driver: 'Otra Persona' })];
    expect(create().next()).toBeNull();

    isDriver.set(false);
    weeks[thisWeek] = [departure({})];
    expect(create().next()).toBeNull();
  });
});
