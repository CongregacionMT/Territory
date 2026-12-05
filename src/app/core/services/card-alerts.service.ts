import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Departure } from '@core/models/Departures';
import { getCardStatusInfo, hasStarted } from '@shared/utils/card-status.utils';
import { namesInclude } from '@shared/utils/day-card.utils';
import { departureSortKey } from '@shared/utils/departure-day.utils';
import { AuthService } from './auth.service';
import { DeparturesStoreService } from './departures-store.service';
import { PendingReceiptsService } from './pending-receipts.service';

export interface CardAlert {
  departure: Departure;
  weekId: string;
  /** 0 for today's departure. */
  daysDelayed: number;
}

/** How often "today" and the departure times are checked again while the app is open. */
const CLOCK_MS = 60_000;

/**
 * The cards the logged-in driver still has to send: delayed ones and today's once its time
 * arrived. Cards waiting on the phone for internet are not asked for again.
 */
@Injectable({ providedIn: 'root' })
export class CardAlertsService {
  private readonly auth = inject(AuthService);
  private readonly store = inject(DeparturesStoreService);
  private readonly receipts = inject(PendingReceiptsService);
  private readonly now = signal(new Date());

  /** Oldest first. */
  readonly alerts = computed<CardAlert[]>(() => {
    const name = this.auth.driverName();
    if (!this.auth.isDriver() || !name) return [];

    const now = this.now();
    const waiting = new Set(this.receipts.pending().map((r) => `${r.weekId}|${r.departureId}`));
    return this.store
      .weeklyHistory()
      .flatMap(({ weekId, departure }) =>
        (departure ?? []).map((item) => ({ weekId, departure: item })),
      )
      .filter(({ weekId, departure }) => {
        if (departure.isEvent || !namesInclude(departure.driver ?? '', name)) return false;
        if (waiting.has(`${weekId}|${departure.departureId}`)) return false;
        const { status, skip } = getCardStatusInfo(departure, now);
        return (
          !skip && (status === 'delayed' || status === 'pending') && hasStarted(departure, now)
        );
      })
      .map((item) => ({
        ...item,
        daysDelayed: getCardStatusInfo(item.departure, now).daysDelayed,
      }))
      .sort((a, b) =>
        departureSortKey(a.departure.date, a.departure.schedule).localeCompare(
          departureSortKey(b.departure.date, b.departure.schedule),
        ),
      );
  });

  readonly delayed = computed(() => this.alerts().filter((a) => a.daysDelayed > 0));

  /** Admins: delayed cards of every driver, the same ones the "Control" tab lists. */
  readonly teamDelayed = computed<CardAlert[]>(() => {
    if (!this.auth.isAdmin()) return [];
    const now = this.now();
    return this.store.weeklyHistory().flatMap(({ weekId, departure }) =>
      (departure ?? []).flatMap((item) => {
        if (item.isEvent || !item.driver) return [];
        const { status, skip, daysDelayed } = getCardStatusInfo(item, now);
        return !skip && status === 'delayed' ? [{ weekId, departure: item, daysDelayed }] : [];
      }),
    );
  });

  constructor() {
    effect(() => {
      if (this.auth.isDriver()) untracked(() => this.store.connect());
    });
    const clock = setInterval(() => this.now.set(new Date()), CLOCK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
  }
}
