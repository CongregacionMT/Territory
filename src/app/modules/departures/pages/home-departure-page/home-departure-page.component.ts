import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Component,
  inject,
  ChangeDetectionStrategy,
  DestroyRef,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { TerritoryDataService } from '@core/services/territory-data.service';
import { DeparturesStoreService } from '@core/services/departures-store.service';
import { ActivatedRoute, Router } from '@angular/router';
import { LastGroupService } from '../../services/last-group.service';
import { GroupOption, groupOptions } from '../../utils/group-options';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

import { Departure, WeeklyDeparture, DepartureData } from '@core/models/Departures';
import { DeparturePdfService, PrintMode } from '@core/services/departure-pdf.service';
import { getMonday, getWeekId } from '@shared/utils/date-utils';
import { forkJoin, take } from 'rxjs';

@Component({
  selector: 'app-home-departure-page',
  templateUrl: './home-departure-page.component.html',
  styleUrls: ['./home-departure-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, IconComponent],
})
export class HomeDeparturePageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly territoryDataService = inject(TerritoryDataService);
  private readonly departuresStore = inject(DeparturesStoreService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly lastGroup = inject(LastGroupService);
  private readonly pdfService = inject(DeparturePdfService);

  groups = this.departuresStore.groups;
  weeklyHistory = this.departuresStore.weeklyHistory;

  groupKeys = computed(() => groupOptions(this.groups()));

  // Print state
  showPrintModal = signal(false);
  isPrintingPdf = signal(false);
  pdfGenerated = signal(false);
  selectedPrintWeekId = signal<string>(getWeekId(new Date()));
  readonly printRangeDescription = this.pdfService.getPrintRangeDescription();

  currentWeekOption = computed(() => {
    const weekId = getWeekId(new Date());
    const range = this.pdfService.getPrintWeekRange(weekId);
    return {
      weekId,
      label: range.label,
      relLabel: 'Semana actual',
    };
  });

  futureWeeks = computed(() => {
    const history = this.weeklyHistory();
    const currentWeek = getWeekId(new Date());
    const weeksMap = new Map<string, { weekId: string; label: string; relLabel: string }>();

    const existingFutureWeeks = (history || [])
      .filter((w) => Boolean(w?.weekId) && w.weekId > currentWeek)
      .sort((a, b) => a.weekId.localeCompare(b.weekId));

    for (const w of existingFutureWeeks) {
      const range = this.pdfService.getPrintWeekRange(w.weekId);
      const relLabel = this.getRelativeWeekLabel(w.weekId, currentWeek);
      weeksMap.set(w.weekId, { weekId: w.weekId, label: range.label, relLabel });
    }

    const currentMonday = getMonday(new Date());
    for (let i = 1; i <= 3; i++) {
      const nextMonday = new Date(currentMonday);
      nextMonday.setDate(currentMonday.getDate() + i * 7);
      const futureId = getWeekId(nextMonday);
      if (!weeksMap.has(futureId)) {
        const range = this.pdfService.getPrintWeekRange(futureId);
        const relLabel = this.getRelativeWeekLabel(futureId, currentWeek);
        weeksMap.set(futureId, { weekId: futureId, label: range.label, relLabel });
      }
    }

    return Array.from(weeksMap.values()).sort((a, b) => a.weekId.localeCompare(b.weekId));
  });

  pastWeeks = computed(() => {
    const history = this.weeklyHistory();
    const currentWeek = getWeekId(new Date());

    const past = (history || [])
      .filter((w) => Boolean(w?.weekId) && w.weekId < currentWeek)
      .sort((a, b) => b.weekId.localeCompare(a.weekId));

    return past.map((w) => {
      const range = this.pdfService.getPrintWeekRange(w.weekId);
      const relLabel = this.getRelativeWeekLabel(w.weekId, currentWeek);
      return {
        weekId: w.weekId,
        label: range.label,
        relLabel,
      };
    });
  });

  selectedWeekRangeLabel = computed(() => {
    const weekId = this.selectedPrintWeekId();
    if (!weekId) return '';
    return this.pdfService.getPrintWeekRange(weekId).label;
  });

  selectedWeekRelLabel = computed(() => {
    const weekId = this.selectedPrintWeekId();
    const currentWeek = getWeekId(new Date());
    return this.getRelativeWeekLabel(weekId, currentWeek);
  });

  selectedWeekBadgeClass = computed(() => {
    const weekId = this.selectedPrintWeekId();
    const currentWeek = getWeekId(new Date());
    if (weekId === currentWeek) {
      return 'bg-primary/15 text-primary';
    }
    if (weekId > currentWeek) {
      return 'bg-success/15 text-success';
    }
    return 'bg-surface-3 text-content-muted';
  });

  isCustomWeekSelected = computed(() => {
    const sel = this.selectedPrintWeekId();
    const current = getWeekId(new Date());
    if (sel === current) return false;
    const inFuture = this.futureWeeks().some((w) => w.weekId === sel);
    const inPast = this.pastWeeks().some((w) => w.weekId === sel);
    return !inFuture && !inPast;
  });

  /** Came from "Imprimir salidas": only the print dialog is shown, then back to the departures. */
  private readonly printOnly = this.route.snapshot.queryParamMap.has('imprimir');

  constructor() {
    this.departuresStore.connect();
    if (this.printOnly) this.openPrintModal();

    effect(() => {
      const targetLink = this.groupToOpen(this.groupKeys());
      if (targetLink && !this.printOnly) untracked(() => this.openGroup(targetLink));
    });
  }

  /**
   * Salidas never asks for the group: it opens on the one last looked at on this phone,
   * or the first one. The group buttons on that page switch it.
   */
  private groupToOpen(keys: GroupOption[]): string | null {
    if (keys.length === 0) return null;
    const remembered = this.lastGroup.get();
    return (keys.find((key) => String(key.number) === remembered) ?? keys[0]).link;
  }

  private openGroup(link: string): void {
    setTimeout(() => {
      // replaceUrl: going "back" must not land here and bounce forward again.
      void this.router.navigate(['/salidas/' + link], { replaceUrl: true });
    });
  }

  // ==========================================
  // Print functionality (all groups)
  // ==========================================

  openPrintModal(): void {
    this.selectedPrintWeekId.set(getWeekId(new Date()));
    this.showPrintModal.set(true);
    this.pdfGenerated.set(false);
  }

  closePrintModal(): void {
    this.showPrintModal.set(false);
    if (!this.printOnly) return;
    const targetLink = this.groupToOpen(this.groupKeys());
    if (targetLink) this.openGroup(targetLink);
  }

  navigatePrintWeek(direction: number): void {
    const currentSel = this.selectedPrintWeekId();
    const baseDate = new Date(currentSel + 'T12:00:00');
    const monday = getMonday(baseDate);
    monday.setDate(monday.getDate() + direction * 7);
    this.selectedPrintWeekId.set(getWeekId(monday));
  }

  onPrintWeekSelect(event: Event): void {
    const select = event.target as HTMLSelectElement;
    if (select?.value) {
      this.selectedPrintWeekId.set(select.value);
    }
  }

  private getRelativeWeekLabel(weekId: string, currentWeekId: string): string {
    if (weekId === currentWeekId) return 'Semana actual';
    const curDate = new Date(currentWeekId + 'T12:00:00');
    const targetDate = new Date(weekId + 'T12:00:00');
    const diffDays = Math.round((targetDate.getTime() - curDate.getTime()) / (1000 * 3600 * 24));
    const diffWeeks = Math.round(diffDays / 7);

    if (diffWeeks === 1) return 'Semana próxima';
    if (diffWeeks > 1) return `En ${diffWeeks} semanas`;
    if (diffWeeks === -1) return 'La semana pasada';
    return `Hace ${Math.abs(diffWeeks)} semanas`;
  }

  printPdf(mode: PrintMode): void {
    this.isPrintingPdf.set(true);
    this.pdfGenerated.set(false);

    try {
      const selectedWeekId = this.selectedPrintWeekId();
      const nextWeekId = this.pdfService.getNextWeekId(selectedWeekId);
      const printRange = this.pdfService.getPrintWeekRange(selectedWeekId);

      // Fetch selected week and next week departures
      forkJoin({
        current: this.territoryDataService.getWeeklyDeparture(selectedWeekId).pipe(take(1)),
        next: this.territoryDataService.getWeeklyDeparture(nextWeekId).pipe(take(1)),
        master: this.territoryDataService.getDepartures().pipe(take(1)),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (result: {
            current?: WeeklyDeparture;
            next?: WeeklyDeparture;
            master?: DepartureData;
          }): void => {
            void (async (): Promise<void> => {
              try {
                let currentDepartures: Departure[] = [];
                let nextDepartures: Departure[] = [];

                if (result.current?.departure && result.current.departure.length > 0) {
                  currentDepartures = result.current.departure;
                } else if (result.master?.departure && result.master.departure.length > 0) {
                  currentDepartures = result.master.departure;
                }

                if (result.next?.departure && result.next.departure.length > 0) {
                  nextDepartures = result.next.departure;
                }

                const printDepartures = this.pdfService.getDeparturesForPrintWeek(
                  currentDepartures,
                  nextDepartures,
                  selectedWeekId,
                );

                const groupNumbers = this.groupKeys().map((g) => g.number);

                const pdfBytes = await this.pdfService.generateAllGroupsPdf(
                  printDepartures,
                  printRange.label,
                  mode,
                  groupNumbers,
                );

                const modeLabel = mode === 'color' ? 'color' : 'bn';
                const filename = `salidas_${selectedWeekId}_todos_${modeLabel}.pdf`;
                this.pdfService.downloadPdf(pdfBytes, filename);

                this.isPrintingPdf.set(false);
                this.pdfGenerated.set(true);

                setTimeout(() => {
                  this.pdfGenerated.set(false);
                  this.closePrintModal();
                }, 3000);
              } catch (error) {
                console.error('Error generating PDF:', error);
              } finally {
                this.isPrintingPdf.set(false);
              }
            })();
          },
          error: (error: unknown) => {
            console.error('Error fetching departures for PDF:', error);
            this.isPrintingPdf.set(false);
          },
        });
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.isPrintingPdf.set(false);
    }
  }
}
