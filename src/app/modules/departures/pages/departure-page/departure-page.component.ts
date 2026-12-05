import {
  Component,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
  effect,
} from '@angular/core';
import { FormControl, FormsModule } from '@angular/forms';
import { DeparturesStoreService } from '@core/services/departures-store.service';
import { NetworkService } from '@core/services/network.service';
import { AuthService } from '@core/services/auth.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { WeeklyDeparture } from '@core/models/Departures';
import { NgClass } from '@angular/common';
import { DeparturesCardsComponent } from '../../../../shared/components/departures-cards/departures-cards.component';
import {
  formatWeekRange,
  formatWeekRangeShort,
  getMonday,
  getWeekId,
} from '@shared/utils/date-utils';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { LastGroupService } from '../../services/last-group.service';
import { groupOptions } from '../../utils/group-options';
import { MyNextDepartureComponent } from '../../../../shared/components/my-next-departure/my-next-departure.component';

@Component({
  selector: 'app-departure-page',
  templateUrl: './departure-page.component.html',
  styleUrls: ['./departure-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DeparturesCardsComponent,
    RouterLink,
    NgClass,
    FormsModule,
    IconComponent,
    MyNextDepartureComponent,
  ],
})
export class DeparturePageComponent {
  private readonly departuresStore = inject(DeparturesStoreService);
  private readonly rutaActiva = inject(ActivatedRoute);
  private readonly lastGroup = inject(LastGroupService);
  public networkService = inject(NetworkService);
  protected readonly isAdmin = inject(AuthService).isAdmin;

  /** Group in the URL ("grupo/2"), kept live: switching group reuses this page and keeps the week. */
  private readonly groupParam = toSignal(
    this.rutaActiva.paramMap.pipe(map((params) => params.get('number'))),
    { initialValue: (this.rutaActiva.snapshot.params['number'] as string | undefined) ?? null },
  );
  /** Group being shown; 0 = general departures. */
  readonly currentGroup = computed(() => Number(this.groupParam() ?? 0) || 0);
  /** Every group, always on screen, so it is obvious which one is shown and switching is one tap. */
  readonly groupOptions = computed(() => groupOptions(this.departuresStore.groups()));
  readonly groupColumns = computed(() => {
    const count = this.groupOptions().length;
    return count === 4 ? 2 : Math.min(count, 3);
  });

  dateDeparture = new FormControl(getWeekId(new Date()));
  showHistory = signal(false);

  // Reactive state
  selectedWeekId = signal<string>(getWeekId(new Date()));
  isCurrentWeek = computed(() => this.selectedWeekId() === getWeekId(new Date()));

  // Data streams converted to Signals
  weeklyHistory = this.departuresStore.weeklyHistory;

  // Kept in the session-long store: returning to a loaded week shows its data immediately.
  departures$ = computed(() => this.departuresStore.weekDepartures(this.selectedWeekId())());

  pastWeeks = computed(() => {
    const history = this.weeklyHistory();
    const currentWeekId = getWeekId(new Date());
    return history
      .filter((w) => w.weekId < currentWeekId)
      .sort((a, b) => b.weekId.localeCompare(a.weekId));
  });

  futureWeeks = computed(() => {
    const history = this.weeklyHistory();
    const currentWeekId = getWeekId(new Date());
    const existingFutureWeeks = history
      .filter((w) => w.weekId > currentWeekId)
      .sort((a, b) => a.weekId.localeCompare(b.weekId));

    const nextThreeWeeks: WeeklyDeparture[] = [];
    const mondayCurrent = getMonday(new Date());

    for (let i = 1; i <= 3; i++) {
      const nextMonday = new Date(mondayCurrent);
      nextMonday.setDate(mondayCurrent.getDate() + i * 7);
      const weekId = getWeekId(nextMonday);

      const match = existingFutureWeeks.find((w) => w.weekId === weekId);
      if (match) {
        nextThreeWeeks.push(match);
      } else {
        nextThreeWeeks.push({
          id: `virtual-${weekId}`,
          weekId: weekId,
          departure: [],
        });
      }
    }
    return nextThreeWeeks;
  });

  constructor() {
    this.departuresStore.connect();
    // Salidas opens on the group last looked at on this phone.
    effect(() => {
      const group = this.groupParam();
      if (group) this.lastGroup.set(group);
    });

    // Effect to keep FormControl in sync with signal for HTML compatibility
    effect(() => {
      this.dateDeparture.setValue(this.selectedWeekId(), { emitEvent: false });
    });
  }

  selectWeek(id: string): void {
    this.showHistory.set(false);

    if (id === 'actual') {
      this.selectedWeekId.set(getWeekId(new Date()));
      return;
    }

    let weekId = id;
    if (id.startsWith('virtual-')) {
      weekId = id.replace('virtual-', '');
    } else {
      const historyRecord = this.weeklyHistory().find((w) => w.id === id || w.weekId === id);
      if (historyRecord) {
        weekId = historyRecord.weekId;
      }
    }

    this.selectedWeekId.set(weekId);
  }

  getFormattedDate(date: string): string {
    return formatWeekRange(date);
  }

  getShortDate(date: string): string {
    return formatWeekRangeShort(date);
  }

  navigateWeek(direction: number): void {
    const val = this.selectedWeekId();
    let baseDate: Date;

    if (!val || val === 'actual') {
      baseDate = new Date();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      baseDate = new Date(val + 'T12:00:00');
    } else {
      baseDate = new Date();
    }

    const currentMonday = getMonday(baseDate);
    const targetMonday = new Date(currentMonday);
    targetMonday.setDate(currentMonday.getDate() + direction * 7);

    this.selectedWeekId.set(getWeekId(targetMonday));
  }

  getRelativeWeekInfo(): { label: string; badgeClass: string; icon: string } {
    const val = this.selectedWeekId();
    let selectedDate: Date;

    if (!val || val === 'actual') {
      selectedDate = new Date();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      selectedDate = new Date(val + 'T12:00:00');
    } else {
      selectedDate = new Date();
    }

    const currentMonday = getMonday(new Date());
    const selectedMonday = getMonday(selectedDate);

    const diffTime = selectedMonday.getTime() - currentMonday.getTime();
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
    const diffWeeks = Math.round(diffDays / 7);

    if (diffWeeks === 0) {
      return {
        label: 'Esta semana',
        badgeClass: 'badge-current-week',
        icon: 'assets/icons/ui/mdi-calendar-check-ffffff.svg',
      };
    } else if (diffWeeks === 1) {
      return {
        label: 'Semana próxima',
        badgeClass: 'badge-future-week',
        icon: 'assets/icons/ui/mdi-calendar-arrow-right-ffffff.svg',
      };
    } else if (diffWeeks > 1) {
      return {
        label: `En ${diffWeeks} semanas`,
        badgeClass: 'badge-future-week',
        icon: 'assets/icons/ui/mdi-calendar-arrow-right-ffffff.svg',
      };
    } else if (diffWeeks === -1) {
      return {
        label: 'La semana pasada',
        badgeClass: 'badge-past-week',
        icon: 'assets/icons/ui/mdi-calendar-arrow-left-ffffff.svg',
      };
    } else {
      return {
        label: `Hace ${Math.abs(diffWeeks)} semanas`,
        badgeClass: 'badge-past-week',
        icon: 'assets/icons/ui/mdi-calendar-arrow-left-ffffff.svg',
      };
    }
  }
}
