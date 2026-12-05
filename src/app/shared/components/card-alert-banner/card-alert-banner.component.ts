import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { CardAlertsService } from '@core/services/card-alerts.service';
import { territoryRoute, weekdayAndDay } from '../../utils/departure-day.utils';
import { IconComponent } from '../../ui/icon/icon.component';

/**
 * Reminds a driver, on every screen, of the cards still to send. Red and pulsing when one is
 * delayed; amber for today's.
 */
@Component({
  selector: 'app-card-alert-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  template: `
    @if (view(); as alert) {
      <section
        class="mx-4 mt-3 lg:mx-auto lg:max-w-xl rounded-2xl p-4 flex flex-col gap-3 shadow-lg"
        [class]="alert.late ? 'bg-red-600 text-white' : 'bg-amber-400 text-slate-900'"
        aria-labelledby="card-alert-title"
      >
        <div class="flex items-start gap-3">
          <span class="relative flex shrink-0 items-center justify-center w-11 h-11">
            @if (alert.late) {
              <span
                class="absolute inset-0 rounded-full bg-white/60 animate-ping motion-reduce:hidden"
                aria-hidden="true"
              ></span>
            }
            <span
              class="relative flex items-center justify-center w-11 h-11 rounded-full bg-white text-red-600"
            >
              <app-icon name="alert" />
            </span>
          </span>
          <div class="min-w-0">
            <h2 id="card-alert-title" class="m-0 text-xl font-bold leading-tight">
              {{ alert.title }}
            </h2>
            <p class="m-0 mt-1 text-base font-semibold leading-snug">{{ alert.detail }}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <a
            [routerLink]="alert.route"
            [queryParams]="alert.query"
            class="basis-full sm:basis-0 grow inline-flex items-center justify-center gap-2 min-h-14 px-4 rounded-xl bg-white text-slate-900 text-lg font-bold no-underline"
          >
            <app-icon name="upload" />Enviar tarjeta
          </a>
          <a
            routerLink="/mis-tarjetas"
            class="grow sm:grow-0 inline-flex items-center justify-center min-h-12 px-4 rounded-xl border-2 border-current text-base font-bold no-underline"
            [class]="alert.late ? 'text-white' : 'text-slate-900'"
          >
            {{ alert.listLabel }}
          </a>
        </div>
      </section>
    }
  `,
})
export class CardAlertBannerComponent {
  private readonly cards = inject(CardAlertsService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly view = computed(() => {
    // Not where the person is already dealing with it: the list, or the card of a departure.
    const url = this.url();
    if (url.startsWith('/mis-tarjetas') || url.includes('departureId=')) return null;

    const all = this.cards.alerts();
    const delayed = this.cards.delayed();
    const first = delayed[0] ?? all[0];
    if (!first) return null;

    const late = delayed.length > 0;
    const { departure, weekId, daysDelayed } = first;
    const territory = departure.territory?.[0] ?? '';
    const days = daysDelayed === 1 ? 'día' : 'días';
    const when = late
      ? `${weekdayAndDay(departure.date)} · hace ${daysDelayed} ${days}`
      : `Hoy a las ${departure.schedule} hs`;
    return {
      late,
      title: late ? lateTitle(delayed.length) : 'Falta enviar la tarjeta de hoy',
      detail: territory ? `Territorio ${territory} · ${when}` : when,
      route: territory ? territoryRoute(departure.location, territory) : '/mis-tarjetas',
      query: territory ? { departureId: departure.departureId, weekId } : {},
      listLabel: all.length > 1 ? `Ver las ${all.length}` : 'Ver mis tarjetas',
    };
  });
}

function lateTitle(count: number): string {
  return count === 1 ? 'Tenés 1 tarjeta atrasada' : `Tenés ${count} tarjetas atrasadas`;
}
