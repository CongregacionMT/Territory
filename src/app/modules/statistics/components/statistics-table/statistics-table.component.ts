import { ChangeDetectionStrategy, Component, input, output, computed } from '@angular/core';
import { Card } from '@core/models/Card';
import { DatePipe } from '@angular/common';
import {
  calculateDaysSinceTerritoryCompletion,
  getMostRecentCompletedTerritoryCard,
  getMostRecentTerritoryCompletionDate,
} from '@shared/utils/territory-completion.utils';

function getPriorityColor(days: number, green: number, blue: number, yellow: number): string {
  if (days < green) return 'success';
  if (days < blue) return 'primary';
  return days < yellow ? 'warning' : 'danger';
}

const STATUS_LABELS: Record<string, string> = {
  success: 'Reciente',
  primary: 'Pendiente',
  warning: 'Necesario',
  danger: 'Urgente',
};

/** Full class names (Tailwind only generates classes it can read whole in the source). */
const STATUS_STYLES: Record<string, { row: string; border: string; chip: string }> = {
  success: {
    row: 'bg-success/10 hover:bg-success/20',
    border: 'border-success',
    chip: 'bg-success/15 text-success',
  },
  primary: {
    row: 'bg-primary/10 hover:bg-primary/20',
    border: 'border-primary',
    chip: 'bg-primary/15 text-primary',
  },
  warning: {
    row: 'bg-warning/10 hover:bg-warning/20',
    border: 'border-warning',
    chip: 'bg-warning/15 text-warning',
  },
  danger: {
    row: 'bg-danger/10 hover:bg-danger/20',
    border: 'border-danger',
    chip: 'bg-danger/15 text-danger',
  },
};

function getLastEndData(dataList: Card[]): Date | undefined {
  return getMostRecentTerritoryCompletionDate(dataList) ?? undefined;
}

type CardPropertyValue = string | number | undefined;

function getCardProperty(card: Card, prop: string): CardPropertyValue {
  return (card as unknown as Record<string, CardPropertyValue>)[prop];
}

function compareTerritoryCards(a: Card[], b: Card[], prop: string): number {
  if (prop === 'start' || prop === 'end') {
    const timeA = getLastEndData(a)?.getTime() ?? 0;
    const timeB = getLastEndData(b)?.getTime() ?? 0;
    return timeA - timeB;
  }

  if (prop === 'numberTerritory' || prop === 'territory') {
    const valA = a[0] ? getCardProperty(a[0], prop) : null;
    const valB = b[0] ? getCardProperty(b[0], prop) : null;
    const numA = Number.parseInt(String(valA), 10);
    const numB = Number.parseInt(String(valB), 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
  }

  if (prop === 'applesData') {
    const lenA = a[0]?.applesData?.length || 0;
    const lenB = b[0]?.applesData?.length || 0;
    return lenA - lenB;
  }

  const valA = a[0] ? getCardProperty(a[0], prop) : null;
  const valB = b[0] ? getCardProperty(b[0], prop) : null;
  if (valA == null || valB == null) return 0;
  if (valA < valB) return -1;
  return valA > valB ? 1 : 0;
}

@Component({
  selector: 'app-statistics-table',
  standalone: true,
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-surface-2 border border-outline/30 rounded-2xl shadow-sm mb-8 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr class="bg-surface-3/60 border-b border-outline/30">
              <th
                scope="col"
                [attr.aria-sort]="getAriaSort('numberTerritory')"
                class="pl-6 py-4 text-content-muted text-xs font-bold uppercase tracking-wider"
              >
                <button
                  type="button"
                  (click)="onSort('numberTerritory')"
                  class="flex items-center gap-2 min-h-10 border-0 bg-transparent text-inherit uppercase font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded p-1 cursor-pointer"
                  aria-label="Ordenar tabla por número de territorio"
                >
                  Territorio
                  <i
                    [class]="getIcon('numberTerritory')"
                    class="text-primary"
                    aria-hidden="true"
                  ></i>
                </button>
              </th>
              <th
                scope="col"
                [attr.aria-sort]="getAriaSort('applesData')"
                class="py-4 text-content-muted text-xs font-bold uppercase tracking-wider"
              >
                <button
                  type="button"
                  (click)="onSort('applesData')"
                  class="flex items-center gap-2 min-h-10 border-0 bg-transparent text-inherit uppercase font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded p-1 cursor-pointer"
                  aria-label="Ordenar tabla por manzanas"
                >
                  Manzanas
                  <i [class]="getIcon('applesData')" class="text-primary" aria-hidden="true"></i>
                </button>
              </th>
              <th
                scope="col"
                [attr.aria-sort]="getAriaSort('end')"
                class="pr-6 py-4 text-content-muted text-xs font-bold uppercase tracking-wider text-right"
              >
                <button
                  type="button"
                  (click)="onSort('end')"
                  class="flex items-center justify-end gap-2 ml-auto min-h-10 border-0 bg-transparent text-inherit uppercase font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded p-1 cursor-pointer"
                  aria-label="Ordenar tabla por fecha de última vez completado"
                >
                  Última vez completado
                  <i [class]="getIcon('end')" class="text-primary" aria-hidden="true"></i>
                </button>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline/30">
            @for (dataList of sortedData(); track dataList) {
              @let rowStatus = paintRow(dataList);
              <tr class="transition-colors duration-150" [class]="rowClasses(rowStatus)">
                <td class="pl-5 py-4 border-l-[6px] border-solid" [class]="statusBorder(rowStatus)">
                  <div class="flex items-center gap-2.5 flex-wrap">
                    <span class="font-bold text-content text-base tracking-wide">
                      Número {{ dataList[0].numberTerritory }}
                    </span>
                    <span
                      class="inline-flex items-center h-6 px-2 rounded-full text-xs font-bold"
                      [class]="statusChip(rowStatus)"
                    >
                      {{ statusLabel(rowStatus) }}
                    </span>
                    @let personalEntry = getPersonalEntry(dataList[0].numberTerritory);
                    @if (personalEntry) {
                      <span
                        class="inline-flex items-center gap-1 h-6 px-2 rounded-full bg-surface-3 text-content text-xs font-bold"
                        [title]="'Publicador: ' + (personalEntry.publisher || '')"
                      >
                        <i class="fas fa-home" aria-hidden="true"></i> Territorio personal
                      </span>
                    }
                  </div>
                </td>
                <td class="py-4">
                  @let displayCard = getDisplayCard(dataList);
                  @if (displayCard?.applesData && displayCard.applesData.length > 0) {
                    <span
                      class="px-3 py-1 bg-surface-2 text-content border border-outline/30 text-xs font-semibold rounded-full"
                    >
                      {{ displayCard.applesData.length }} manzanas
                    </span>
                  } @else {
                    <span class="text-content-muted text-xs italic font-medium">Sin actividad</span>
                  }
                </td>
                <td class="pr-6 py-4 text-right">
                  <div class="flex flex-col items-end">
                    <span class="font-bold text-content text-sm md:text-base">
                      @let lastEnd = getLastEnd(dataList);
                      @if (lastEnd) {
                        {{ lastEnd | date: 'dd/MM/yyyy' }}
                      } @else {
                        <span
                          class="px-3 py-1 bg-danger/15 text-danger text-xs font-bold rounded-full"
                          >NUNCA</span
                        >
                      }
                    </span>
                    <span class="text-content-muted text-xs mt-1 font-medium">
                      {{
                        displayCard?.driver && displayCard.driver !== 'Nadie'
                          ? 'Por ' + displayCard.driver
                          : 'Sin asignar'
                      }}
                    </span>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="3" class="text-center py-12">
                  <div
                    class="w-16 h-16 bg-surface-3 rounded-full flex items-center justify-center mx-auto mb-4"
                  >
                    <i
                      class="fas fa-folder-open text-2xl text-content-muted"
                      aria-hidden="true"
                    ></i>
                  </div>
                  <p class="text-content-muted font-medium">
                    No hay actividad registrada en este periodo
                  </p>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class StatisticsTableComponent {
  data = input.required<Card[][]>();
  path = input.required<string>();
  order = input.required<number>();
  personalTerritories = input.required<Card[]>();

  personalTerritoriesMap = computed(() => {
    const map = new Map<number, Card>();
    for (const t of this.personalTerritories()) {
      const num = Number.parseInt(String(t.territory), 10);
      if (!Number.isNaN(num)) {
        map.set(num, t);
      }
    }
    return map;
  });

  sortedData = computed(() => {
    const dataArray = [...this.data()];
    const prop = this.path();

    dataArray.sort((a, b) => compareTerritoryCards(a, b, prop));

    if (this.order() !== 1) {
      dataArray.reverse();
    }

    return dataArray;
  });

  // Legend thresholds
  greenThreshold = input.required<number>();
  blueThreshold = input.required<number>();
  yellowThreshold = input.required<number>();

  sortChanged = output<string>();

  onSort(prop: string): void {
    this.sortChanged.emit(prop);
  }

  getIcon(prop: string): string {
    if (this.path() !== prop) return 'fa fa-sort opacity-50';
    return this.order() === -1 ? 'fa fa-sort-down text-primary' : 'fa fa-sort-up text-primary';
  }

  getAriaSort(prop: string): string | null {
    if (this.path() !== prop) return null;
    return this.order() === 1 ? 'ascending' : 'descending';
  }

  getLastEnd(dataList: Card[]): Date | undefined {
    return getLastEndData(dataList);
  }

  getDisplayCard(dataList: Card[]): Card {
    const completedCard = getMostRecentCompletedTerritoryCard(dataList);
    return completedCard || dataList[0];
  }

  paintRow(dataList: Card[]): string {
    const lastEnd = this.getLastEnd(dataList);

    if (!lastEnd) return 'danger';

    const days = calculateDaysSinceTerritoryCompletion(lastEnd);
    return getPriorityColor(
      days,
      this.greenThreshold(),
      this.blueThreshold(),
      this.yellowThreshold(),
    );
  }

  /** Words for each status, the same as the legend, so the row never relies on color alone. */
  statusLabel(status: string): string {
    return STATUS_LABELS[status] ?? '';
  }

  rowClasses(status: string): string {
    return STATUS_STYLES[status]?.row ?? '';
  }

  statusBorder(status: string): string {
    return STATUS_STYLES[status]?.border ?? '';
  }

  statusChip(status: string): string {
    return STATUS_STYLES[status]?.chip ?? '';
  }

  getPersonalEntry(number: string | number | undefined): Card | undefined {
    if (number === undefined) return undefined;
    const searchNum = Number.parseInt(String(number), 10);
    return this.personalTerritoriesMap().get(searchNum);
  }
}
