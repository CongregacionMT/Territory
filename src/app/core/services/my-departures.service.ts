import { Injectable, computed, inject } from '@angular/core';
import { Departure } from '@core/models/Departures';
import { getMonday, getWeekId } from '@shared/utils/date-utils';
import { namesInclude, todayIsoDate } from '@shared/utils/day-card.utils';
import { departureSortKey } from '@shared/utils/departure-day.utils';
import { AuthService } from './auth.service';
import { DeparturesStoreService } from './departures-store.service';

export interface MyDeparture {
  departure: Departure;
  weekId: string;
}

/**
 * The next departure the logged-in driver leads (this week or next), so the app can answer
 * "¿cuándo me toca y qué territorio hago?" at a glance.
 */
@Injectable({ providedIn: 'root' })
export class MyDeparturesService {
  private readonly auth = inject(AuthService);
  private readonly store = inject(DeparturesStoreService);

  readonly next = computed<MyDeparture | null>(() => {
    const name = this.auth.driverName();
    if (!this.auth.isDriver() || !name) return null;

    const today = todayIsoDate();
    const thisWeek = getWeekId(new Date());
    const nextMonday = getMonday(new Date());
    nextMonday.setDate(nextMonday.getDate() + 7);
    const nextWeek = getWeekId(nextMonday);

    const mine: MyDeparture[] = [];
    for (const weekId of [thisWeek, nextWeek]) {
      for (const departure of this.store.weekDepartures(weekId)() ?? []) {
        if (departure.isEvent || !departure.date || departure.date < today) continue;
        if (namesInclude(departure.driver ?? '', name)) mine.push({ departure, weekId });
      }
    }
    mine.sort((a, b) =>
      departureSortKey(a.departure.date, a.departure.schedule).localeCompare(
        departureSortKey(b.departure.date, b.departure.schedule),
      ),
    );
    return mine[0] ?? null;
  });
}
