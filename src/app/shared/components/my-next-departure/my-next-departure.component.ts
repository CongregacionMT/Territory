import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MyDeparturesService } from '@core/services/my-departures.service';
import { friendlyDay, territoryRoute } from '../../utils/departure-day.utils';
import { IconComponent } from '../../ui/icon/icon.component';

/** "Te toca conducir": the logged-in driver's next departure, with direct access to its territories. */
@Component({
  selector: 'app-my-next-departure',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    @if (next(); as mine) {
      <section
        class="w-full rounded-2xl border-2 border-primary bg-primary/10 p-4 flex flex-col gap-3"
        aria-labelledby="my-next-title"
      >
        <h2 id="my-next-title" class="m-0 flex items-center gap-2 text-base font-bold text-primary">
          <app-icon name="user" small />Te toca conducir
        </h2>
        <p class="m-0 flex flex-col text-content">
          <span class="text-2xl font-bold leading-tight">{{ day() }}</span>
          <span class="text-xl font-bold leading-tight tabular-nums"
            >a las {{ mine.departure.schedule }} hs</span
          >
        </p>
        <p class="m-0 flex items-start gap-2 text-lg text-content">
          <app-icon name="pin" class="mt-0.5 text-content-muted" />
          <span>{{ mine.departure.point }}</span>
        </p>
        <div class="flex flex-wrap gap-2">
          @for (territory of mine.departure.territory; track territory) {
            <a
              [routerLink]="routeFor(territory)"
              [queryParams]="{ departureId: mine.departure.departureId, weekId: mine.weekId }"
              class="inline-flex items-center gap-2 min-h-12 px-4 rounded-xl bg-primary text-primary-on text-lg font-bold no-underline"
            >
              <app-icon name="map" />Territorio {{ territory }}
            </a>
          }
          @if (mine.departure.maps) {
            <a
              [href]="mine.departure.maps"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-2 min-h-12 px-4 rounded-xl border border-outline bg-surface-2 text-content font-medium no-underline"
            >
              <img
                src="assets/icons/ui/logos-google-maps-default.svg"
                width="18"
                height="18"
                alt=""
              />Cómo llegar
            </a>
          }
        </div>
      </section>
    }
  `,
})
export class MyNextDepartureComponent {
  protected readonly next = inject(MyDeparturesService).next;
  protected readonly day = computed(() => {
    const mine = this.next();
    return mine ? friendlyDay(mine.departure.date) : '';
  });

  protected routeFor(territory: string): string {
    const mine = this.next();
    return mine ? territoryRoute(mine.departure.location, territory) : '/territorios';
  }
}
