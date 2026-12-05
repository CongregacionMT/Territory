import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { CartData } from '@core/models/Cart';
import { AuthService } from '@core/services/auth.service';
import { IconComponent } from '../../ui/icon/icon.component';
import { headerClassesFor, namesInclude, timePillClassesFor } from '../../utils/day-card.utils';
import { weekdayIndex, weekdayName, weekOrder } from '../../utils/weekday.utils';

/**
 * The cart's weekly program: fixed days of the week that repeat, so no day is ever "past".
 * Entries are saved with a date, but only its day of the week matters.
 */
@Component({
  selector: 'app-cart-assignment-cards',
  templateUrl: './cart-assignment-cards.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  styleUrls: ['./cart-assignment-cards.component.scss'],
})
export class CartAssignmentCardsComponent {
  private readonly auth = inject(AuthService);

  readonly cartData = input<CartData[]>([] as CartData[]);

  /** Monday to Sunday, then by time. */
  readonly days = computed(() =>
    [...this.cartData()].sort(
      (a, b) =>
        weekOrder(a.date) - weekOrder(b.date) || compareTimes(a.schedule || '', b.schedule || ''),
    ),
  );

  isToday(date: string): boolean {
    return weekdayIndex(date) === new Date().getDay();
  }

  getDayLabel(date: string): string {
    return weekdayName(date);
  }

  getHeaderClasses(color: string): string {
    return headerClassesFor(color);
  }

  getTimePillClasses(color: string): string {
    return timePillClassesFor(color);
  }

  /** Today keeps the admin's header color; it is marked with a ring and the HOY badge instead. */
  cardClasses(cart: CartData): string {
    return this.isToday(cart.date) ? 'border-transparent ring-[3px] ring-primary shadow-lg' : '';
  }

  /** True when the logged-in person is one of the assigned publishers. */
  isMine(cart: CartData): boolean {
    return namesInclude(cart.assignment, this.auth.driverName());
  }
}

/** Entries without a time go last. */
function compareTimes(timeA: string, timeB: string): number {
  if (!timeA || !timeB) return Number(!timeA) - Number(!timeB);
  return timeA.padStart(5, '0').localeCompare(timeB.padStart(5, '0'));
}
