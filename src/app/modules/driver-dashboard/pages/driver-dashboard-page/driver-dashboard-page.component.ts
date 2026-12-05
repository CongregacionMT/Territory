import {
  Component,
  OnInit,
  inject,
  computed,
  ChangeDetectionStrategy,
  effect,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgClass, TitleCasePipe, DatePipe } from '@angular/common';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { AuthService } from '@core/services/auth.service';
import { SpinnerService } from '@core/services/spinner.service';
import { Departure, WeeklyDeparture } from '@core/models/Departures';
import { User } from '@core/models/User';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { DialogService } from '@core/services/dialog.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { namesInclude, todayIsoDate } from '../../../../shared/utils/day-card.utils';
import { CardStatus, getCardStatusInfo } from '../../../../shared/utils/card-status.utils';
import { PendingReceiptsService } from '@core/services/pending-receipts.service';
import {
  buildCardReminderWhatsAppUrl,
  findUserPhoneForDriver,
} from '../../../../shared/utils/card-reminder.utils';
import {
  departureSortKey,
  friendlyDay,
  territoryRoute,
} from '../../../../shared/utils/departure-day.utils';

interface DriverCard {
  weekId: string;
  departure: Departure;
  status: CardStatus;
  daysDelayed: number;
}

/** A departure that has not happened yet: there is no card to send for it. */
function isUpcoming(card: DriverCard): boolean {
  return (card.departure.date ?? '') > todayIsoDate();
}

function sortKeyOf(card: DriverCard): string {
  return departureSortKey(card.departure.date ?? '', card.departure.schedule);
}

/** A driver's cards in one week; the ones queued on the phone count as received. */
function driverCardsOf(weekly: WeeklyDeparture, name: string, waiting: Set<string>): DriverCard[] {
  return (weekly.departure ?? [])
    .filter((dep) => !dep.isEvent && namesInclude(dep.driver ?? '', name))
    .flatMap((departure) => {
      const info = getCardStatusInfo(departure);
      if (info.skip) return [];
      const queued = waiting.has(`${weekly.weekId}|${departure.departureId}`);
      return [
        {
          weekId: weekly.weekId,
          departure,
          status: queued ? ('received' as const) : info.status,
          daysDelayed: info.daysDelayed,
        },
      ];
    });
}

@Component({
  selector: 'app-driver-dashboard-page',
  templateUrl: './driver-dashboard-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgClass, TitleCasePipe, DatePipe, IconComponent],
  providers: [DialogService],
})
export class DriverDashboardPageComponent implements OnInit {
  private readonly territoryDataService = inject(TerritoryDataService);
  private readonly authService = inject(AuthService);
  private readonly spinner = inject(SpinnerService);
  private readonly dialog = inject(DialogService);
  private readonly receipts = inject(PendingReceiptsService);

  readonly driverName = this.authService.driverName;
  protected readonly friendlyDay = friendlyDay;
  protected readonly territoryRoute = territoryRoute;
  readonly isAdmin = this.authService.isAdmin;
  /** Pending cards, sent/canceled history, or (admins) the control of every driver. */
  section = signal<'pending' | 'history' | 'control'>('pending');

  // Data
  private readonly weeklyDepartures = toSignal(this.territoryDataService.getWeeklyDepartures(15), {
    initialValue: [],
  });
  private readonly users = toSignal(this.territoryDataService.getUsers(), {
    initialValue: [] as User[],
  });

  readonly myCards = computed<DriverCard[]>(() => {
    const deps = this.weeklyDepartures() || [];
    const name = this.driverName();
    if (!name) return [];

    // Sent without internet: waiting on the phone, so not to be sent again.
    const waiting = new Set(this.receipts.pending().map((r) => `${r.weekId}|${r.departureId}`));
    const cards = deps.flatMap((weekly) => driverCardsOf(weekly, name, waiting));

    // Ordenar: primero las retrasadas, luego pendientes, luego canceladas/recibidas
    return cards.sort((a, b) => {
      const statusWeight = { delayed: 0, pending: 1, received: 2, canceled: 3 };
      if (statusWeight[a.status] !== statusWeight[b.status]) {
        return statusWeight[a.status] - statusWeight[b.status];
      }
      // Luego por fecha (las más antiguas primero para retrasadas, más nuevas para el resto)
      const dateA = new Date(a.departure.date || '').getTime();
      const dateB = new Date(b.departure.date || '').getTime();
      return a.status === 'delayed' ? dateA - dateB : dateB - dateA;
    });
  });

  private readonly openCards = computed(() =>
    this.myCards().filter((c) => c.status === 'pending' || c.status === 'delayed'),
  );
  /** Cards to send now: today's departures and the delayed ones. */
  readonly pendingCards = computed(() => this.openCards().filter((c) => !isUpcoming(c)));
  /** Departures still to come, soonest first. */
  readonly upcomingCards = computed(() =>
    this.openCards()
      .filter(isUpcoming)
      .sort((a, b) => sortKeyOf(a).localeCompare(sortKeyOf(b))),
  );
  readonly historyCards = computed(() =>
    this.myCards().filter((c) => c.status === 'received' || c.status === 'canceled'),
  );

  readonly allDriversControlCards = computed(() => {
    if (!this.isAdmin()) return [];

    const deps = this.weeklyDepartures() || [];

    const driversMap = new Map<
      string,
      { pending: number; delayed: number; cards: DriverCard[]; originalName: string }
    >();

    const allDepartures = deps.flatMap((w) =>
      (w.departure || []).map((dep) => ({ dep, weekId: w.weekId })),
    );

    for (const { dep, weekId } of allDepartures) {
      if (dep.isEvent || !dep.driver) continue;
      const driverNameOriginal = dep.driver;
      const driverKey = driverNameOriginal.toLowerCase().trim();

      const info = getCardStatusInfo(dep);
      if (info.skip || (info.status !== 'pending' && info.status !== 'delayed')) continue;

      const card: DriverCard = {
        weekId,
        departure: dep,
        status: info.status,
        daysDelayed: info.daysDelayed,
      };

      let driverData = driversMap.get(driverKey);
      if (!driverData) {
        driverData = { pending: 0, delayed: 0, cards: [], originalName: driverNameOriginal };
        driversMap.set(driverKey, driverData);
      }
      driverData.cards.push(card);
      if (info.status === 'pending') driverData.pending++;
      if (info.status === 'delayed') driverData.delayed++;
    }

    return Array.from(driversMap.values())
      .map((data) => ({
        driverName: data.originalName,
        pending: data.pending,
        delayed: data.delayed,
        cards: [...data.cards].sort((a, b) => {
          if (a.status === 'delayed' && b.status !== 'delayed') return -1;
          if (a.status !== 'delayed' && b.status === 'delayed') return 1;
          const dateA = a.departure.date ? new Date(a.departure.date).getTime() : 0;
          const dateB = b.departure.date ? new Date(b.departure.date).getTime() : 0;
          return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
        }),
      }))
      .sort((a, b) => b.delayed - a.delayed || b.pending - a.pending);
  });

  /** Delayed cards of every driver: the reason to open "Control". */
  readonly delayedOfAllDrivers = computed(() =>
    this.allDriversControlCards().reduce((total, driver) => total + driver.delayed, 0),
  );

  /** Set once the person picks a tab, so the automatic choice never overrides them. */
  private tabChosen = false;

  constructor() {
    effect(() => {
      if (this.weeklyDepartures().length > 0) {
        this.spinner.cerrarSpinner();
      }
    });
    // An admin brought here by the red badge for someone else's card lands on "Control".
    effect(() => {
      if (this.tabChosen || this.weeklyDepartures().length === 0) return;
      if (this.pendingCards().length === 0 && this.delayedOfAllDrivers() > 0) {
        this.section.set('control');
      }
    });
  }

  /** A tab picked by the person. */
  selectSection(section: 'pending' | 'history' | 'control'): void {
    this.tabChosen = true;
    this.section.set(section);
  }

  ngOnInit(): void {
    if (this.weeklyDepartures().length === 0) {
      this.spinner.cargarSpinner();
    }
  }

  reminderUrl(driverName: string, card: DriverCard): string | null {
    const contact = findUserPhoneForDriver(this.users(), driverName);
    if (!contact) return null;

    return buildCardReminderWhatsAppUrl({
      phone: contact.phone,
      driverName: contact.displayName,
      territories: card.departure.territory,
      date: card.departure.date ?? '',
      location: card.departure.location ?? '',
      departureId: card.departure.departureId,
      weekId: card.weekId,
      origin: globalThis.location?.origin ?? '',
    });
  }

  getDayOfWeek(dateString: string): string {
    const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const date = new Date(dateString + 'T00:00:00');
    return daysOfWeek[date.getDay()];
  }

  private async confirm(message: string, confirmLabel: string): Promise<boolean> {
    const answer = await firstValueFrom(
      this.dialog.confirmDialog(message, true, { title: 'Confirmar', confirmLabel }),
    );
    return answer === true;
  }

  async markAsCanceled(card: DriverCard): Promise<void> {
    const confirmed = await this.confirm(
      `¿Estás seguro de que querés marcar la salida del ${this.getDayOfWeek(card.departure.date || '')} como no realizada/cancelada?`,
      'Sí, no se hizo',
    );
    if (!confirmed) return;

    this.spinner.cargarSpinner();
    try {
      // Find the weekly departure doc to update
      const weekId = card.weekId;
      const departureId = card.departure.departureId;

      if (!departureId) {
        console.error('No departureId found');
        return;
      }

      await this.territoryDataService.markDepartureAsCanceled(weekId, departureId);
    } catch (err) {
      console.error(err);
    } finally {
      this.spinner.cerrarSpinner();
    }
  }

  async markAsReceived(card: DriverCard): Promise<void> {
    const confirmed = await this.confirm(
      `¿Estás seguro de que querés marcar la salida del ${this.getDayOfWeek(card.departure.date || '')} como recibida?`,
      'Sí, recibida',
    );
    if (!confirmed) return;

    this.spinner.cargarSpinner();
    try {
      const weekId = card.weekId;
      const departureId = card.departure.departureId;

      if (!departureId) {
        console.error('No departureId found');
        return;
      }

      await this.territoryDataService.markDepartureAsReceived(weekId, departureId);
    } catch (err) {
      console.error(err);
    } finally {
      this.spinner.cerrarSpinner();
    }
  }
}
