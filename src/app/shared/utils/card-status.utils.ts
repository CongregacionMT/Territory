import { Departure } from '@core/models/Departures';
import { todayIsoDate } from './day-card.utils';
import { departureSortKey } from './departure-day.utils';

export type CardStatus = 'pending' | 'delayed' | 'received' | 'canceled';

export interface CardStatusInfo {
  status: CardStatus;
  daysDelayed: number;
  /** Too old to be asked for. */
  skip: boolean;
}

/** Departures older than this are no longer asked for. */
const MAX_DAYS_DELAYED = 15;

export function getCardStatusInfo(departure: Departure, now: Date = new Date()): CardStatusInfo {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const days = departure.date
    ? Math.round((today.getTime() - new Date(`${departure.date}T00:00:00`).getTime()) / 86_400_000)
    : 0;
  if (days > MAX_DAYS_DELAYED) return { status: 'pending', daysDelayed: 0, skip: true };

  const daysDelayed = Math.max(days, 0);
  const sent = departure.cardStatus;
  if (sent === 'received' || sent === 'canceled') return { status: sent, daysDelayed, skip: false };
  return { status: daysDelayed > 0 ? 'delayed' : 'pending', daysDelayed, skip: false };
}

/** True once the departure's day and time have arrived. */
export function hasStarted(departure: Departure, now: Date = new Date()): boolean {
  if (!departure.date) return false;
  const current = departureSortKey(todayIsoDate(now), `${now.getHours()}:${now.getMinutes()}`);
  return departureSortKey(departure.date, departure.schedule) <= current;
}
