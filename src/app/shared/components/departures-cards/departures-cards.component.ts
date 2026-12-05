import {
  Component,
  inject,
  input,
  effect,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Departure } from '@core/models/Departures';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { IconComponent } from '../../ui/icon/icon.component';
import {
  headerClassesFor,
  isPastIsoDate,
  namesInclude,
  timePillClassesFor,
} from '../../utils/day-card.utils';
import { friendlyDay, territoryRoute } from '../../utils/departure-day.utils';

/** The entrance animation is a first-visit effect: it must not replay on every return. */
let entranceAnimationPlayed = false;

@Component({
  selector: 'app-departures-cards',
  templateUrl: './departures-cards.component.html',
  styleUrls: ['./departures-cards.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, NgTemplateOutlet],
})
export class DeparturesCardsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);

  readonly departures = input<Departure[]>([] as Departure[]);
  readonly weekId = input<string>('');
  /** Group of the page (0 = general departures, shown to every group). Defaults to the URL. */
  readonly group = input<number>(this.readGroup());
  readonly animateEntrance = !entranceAnimationPlayed;
  private hasScrolled = false;

  /** Days that already happened are folded into one row, opened on demand. */
  readonly showPast = signal(false);

  private readonly visible = computed(() =>
    this.departures().filter((d) => d.group === 0 || d.group === this.group()),
  );
  readonly past = computed(() => this.visible().filter((d) => isPastIsoDate(d.date)));
  readonly upcoming = computed(() => this.visible().filter((d) => !isPastIsoDate(d.date)));
  /** With no departure today, the next one is highlighted as "PRÓXIMA". */
  private readonly nextWhenNoneToday = computed(() => {
    const upcoming = this.upcoming();
    return upcoming.some((d) => this.isToday(d.date)) ? null : (upcoming[0] ?? null);
  });

  constructor() {
    effect(() => {
      const deps = this.departures();
      if (deps.length > 0) entranceAnimationPlayed = true;
      // Not for drivers: their reminders sit at the top and must stay in sight.
      if (deps.length > 0 && !this.hasScrolled && !this.auth.isDriver()) {
        // Bring today's (or the next) departure into view once it is rendered.
        setTimeout(() => {
          if (this.scrollToFocus()) this.hasScrolled = true;
        }, 600);
      }
    });
  }

  private readGroup(): number {
    const parsed = Number(this.route.snapshot.url.at(-1)?.path);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  trackDeparture(index: number, departure: Departure): string {
    return (
      departure.departureId ?? `${departure.date}|${departure.schedule}|${departure.group}|${index}`
    );
  }

  private scrollToFocus(): boolean {
    const focus = document.querySelector('.departure-card.is-focus');
    if (focus) {
      focus.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    }
    return false;
  }

  /** "Hoy · Viernes 27", "Mañana · Sábado 28" or "Domingo 29". */
  dayTitle(departure: Departure): string {
    return friendlyDay(departure.date);
  }

  /** HOY for today's departures; PRÓXIMA for the next one when there is none today. */
  badge(departure: Departure): 'HOY' | 'PRÓXIMA' | null {
    if (this.isToday(departure.date)) return 'HOY';
    return departure === this.nextWhenNoneToday() ? 'PRÓXIMA' : null;
  }

  isToday(dateString: string): boolean {
    const today = new Date();
    const [year, month, day] = dateString.split('-').map(Number);
    return (
      today.getFullYear() === year && today.getMonth() === month - 1 && today.getDate() === day
    );
  }

  addToCalendar(departure: Departure): void {
    // Parse date and time
    // departure.date format: YYYY-MM-DD
    // departure.schedule format: HH:mm
    const datePart = departure.date;
    const timePart = departure.schedule;

    const startDateTime = new Date(`${datePart}T${timePart}:00`);
    const endDateTime = new Date(startDateTime.getTime() + 2 * 60 * 60 * 1000); // Default 2 hours duration

    // Format for Google Calendar: YYYYMMDDTHHmmss
    const formatDate = (date: Date): string => {
      return date.toISOString().replace(/-|:|\.\d\d\d/g, '');
    };

    const start = formatDate(startDateTime);
    const end = formatDate(endDateTime);

    // Include location in title for better context
    const eventName = departure.isEvent ? departure.title : 'Salida a predicar';
    const title = encodeURIComponent(`${eventName} - ${departure.point}`);

    // Build description with Maps link prominently displayed
    let descriptionText = `📍 Lugar: ${departure.point}`;
    if (departure.maps) {
      descriptionText += `\n🗺️ Ver ubicación: ${departure.maps}`;
    }

    if (!departure.isEvent) {
      descriptionText += `\n\n👤 Conductor: ${departure.driver}`;
      descriptionText += `\n📋 Territorios: ${departure.territory?.join(', ') || ''}`;
    }

    const details = encodeURIComponent(descriptionText);

    // Use point name as location (Google Calendar works better with text addresses)
    const location = encodeURIComponent(departure.point);

    const googleCalendarUrl = `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}&location=${location}&sf=true&output=xml`;

    window.open(googleCalendarUrl, '_blank');
  }

  getTerritoryRoute(departure: Departure, territory: string): string {
    return territoryRoute(departure.location, territory);
  }

  getHeaderClasses(color: string): string {
    return headerClassesFor(color);
  }

  getTimePillClasses(color: string): string {
    return timePillClassesFor(color);
  }

  /** Today keeps the admin's header color; it is marked with a ring and the badge instead. */
  cardClasses(departure: Departure): string {
    const entrance = this.animateEntrance ? 'animate-[fadeInUp_0.5s_ease_backwards]' : '';
    return this.badge(departure)
      ? `${entrance} is-focus border-transparent ring-[3px] ring-primary shadow-lg`
      : entrance;
  }

  isPast(dateString: string): boolean {
    return isPastIsoDate(dateString);
  }

  /** A general departure shown on a group page: say so, or both groups look identical. */
  isForAllGroups(departure: Departure): boolean {
    return departure.group === 0 && this.group() !== 0;
  }

  /** True when the logged-in driver leads this departure. */
  isMine(departure: Departure): boolean {
    return !departure.isEvent && namesInclude(departure.driver, this.auth.driverName());
  }
}
