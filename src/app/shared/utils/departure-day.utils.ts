import { environment } from '@environments/environment';
import { todayIsoDate } from './day-card.utils';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function shiftIso(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return todayIsoDate(date);
}

/** "Hoy", "Mañana" or null, so nobody has to work out which day today is. */
export function relativeDay(dateIso: string, now: Date = new Date()): 'Hoy' | 'Mañana' | null {
  const today = todayIsoDate(now);
  if (dateIso === today) return 'Hoy';
  if (dateIso === shiftIso(today, 1)) return 'Mañana';
  return null;
}

/** "Viernes 27" from 2026-11-27. */
export function weekdayAndDay(dateIso: string): string {
  const date = new Date(`${dateIso}T12:00:00`);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()}`;
}

/** "Hoy · Viernes 27", "Mañana · Sábado 28" or "Domingo 29". */
export function friendlyDay(dateIso: string, now: Date = new Date()): string {
  const relative = relativeDay(dateIso, now);
  const day = weekdayAndDay(dateIso);
  return relative ? `${relative} · ${day}` : day;
}

/** Absolute route of a territory card, e.g. "/territorios/TerritorioW-17" for "N°17". */
export function territoryRoute(location: string, territory: string): string {
  const locality = environment.localities.find((l) => l.key === location);
  const prefix = locality ? locality.territoryPrefix : location;
  return `/territorios/${prefix}-${territory.replaceAll(/\D/g, '')}`;
}

/** Sort key: date then time ("9:30" before "18:00"). */
export function departureSortKey(date: string, schedule: string): string {
  const [hours = '0', minutes = '0'] = (schedule || '').split(':');
  return `${date} ${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}
