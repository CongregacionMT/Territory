import { User } from '@core/models/User';
import { namesInclude } from './day-card.utils';
import { territoryRoute } from './departure-day.utils';

const WEEKDAYS_LOWER = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS_LOWER = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export interface ReminderParams {
  phone: string;
  driverName: string;
  territories: readonly string[] | undefined;
  date: string;
  location: string;
  departureId: string | undefined;
  weekId: string;
  origin: string;
}

/** Strips every non-digit character so the number is valid for `wa.me/<digits>`. */
export function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.replaceAll(/\D/g, '');
}

/** Extracts and capitalizes only the first name from a full name string. */
export function extractFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? '';
  if (!first) return '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

/** Finds the first user matching `driverName` that has a usable phone number. */
export function findUserPhoneForDriver(
  users: readonly User[],
  driverName: string,
): { phone: string; displayName: string } | null {
  const match = users.find((u) => {
    const hasPhone = sanitizePhoneForWhatsApp(u.phone ?? '').length > 0;
    if (!hasPhone) return false;
    return namesInclude(driverName, u.displayName ?? '') || namesInclude(driverName, u.user);
  });

  if (!match) return null;
  return {
    phone: sanitizePhoneForWhatsApp(match.phone ?? ''),
    displayName: match.displayName || driverName,
  };
}

/** Formats a YYYY-MM-DD date as "martes 1 de diciembre". */
export function formatReminderDay(dateIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return dateIso;
  const [, monthStr, dayStr] = dateIso.split('-');
  const dayNumber = Number(dayStr);
  const monthIndex = Number(monthStr) - 1;
  const monthName = MONTHS_LOWER[monthIndex];
  const weekdayIndex = new Date(`${dateIso}T12:00:00`).getDay();
  const weekday = WEEKDAYS_LOWER[weekdayIndex] ?? '';
  if (!monthName) return dateIso;
  return weekday ? `${weekday} ${dayNumber} de ${monthName}` : `${dayNumber} de ${monthName}`;
}

/** Builds the direct URL to open and submit the territory card. */
export function buildTerritoryCardUrl(
  origin: string,
  location: string,
  territories: readonly string[] | undefined,
  departureId: string | undefined,
  weekId: string,
): string {
  let cleanOrigin = origin;
  while (cleanOrigin.endsWith('/')) {
    cleanOrigin = cleanOrigin.slice(0, -1);
  }
  if (!territories || territories.length === 0) {
    return `${cleanOrigin}/mis-tarjetas`;
  }

  const path = territoryRoute(location, territories[0]);
  const params = new URLSearchParams();
  if (departureId) params.set('departureId', departureId);
  if (weekId) params.set('weekId', weekId);
  const query = params.toString();
  return query ? `${cleanOrigin}${path}?${query}` : `${cleanOrigin}${path}`;
}

/** Builds the `https://wa.me/...` link with the reminder message (first name only + direct URL). */
export function buildCardReminderWhatsAppUrl(params: ReminderParams): string {
  const sanitizedPhone = sanitizePhoneForWhatsApp(params.phone);
  if (!sanitizedPhone) return '';

  const firstName = extractFirstName(params.driverName);
  const greeting = firstName ? `Hola ${firstName}` : 'Hola';
  const territoryText = params.territories?.length ? params.territories.join(', ') : 'asignado';
  const dayText = formatReminderDay(params.date);
  const cardUrl = buildTerritoryCardUrl(
    params.origin,
    params.location,
    params.territories,
    params.departureId,
    params.weekId,
  );

  const message = [
    `${greeting}, buen día.`,
    `Te escribo para recordarte que quedó pendiente el envío de la tarjeta del territorio ${territoryText} correspondiente al ${dayText}.`,
    `Podés completarla y enviarla desde este enlace:\n${cardUrl}`,
    '¡Muchas gracias!',
  ].join('\n\n');

  return `https://wa.me/${sanitizedPhone}?text=${encodeURIComponent(message)}`;
}
