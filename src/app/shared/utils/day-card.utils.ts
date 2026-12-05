/**
 * Shared rules for the day cards of Salidas and Carrito.
 */

/** The admin picks one of six colors per day; each keeps AA contrast with its text color. */
export function headerClassesFor(color: string): string {
  switch (color) {
    case 'primary':
      return 'bg-blue-600 text-white';
    case 'success':
      return 'bg-emerald-700 text-white';
    case 'warning':
      return 'bg-amber-400 text-slate-900';
    case 'danger':
      return 'bg-red-600 text-white';
    case 'info':
      return 'bg-cyan-700 text-white';
    default:
      return 'bg-slate-600 text-white';
  }
}

/** The time pill needs a lighter shade on amber, where a dark one turns muddy brown. */
export function timePillClassesFor(color: string): string {
  return color === 'warning' ? 'bg-slate-900/10' : 'bg-black/20';
}

/** Today's date as YYYY-MM-DD in the device's time zone. */
export function todayIsoDate(now: Date = new Date()): string {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

/** True for a YYYY-MM-DD date before today. Anything else (e.g. a weekday name) never counts as past. */
export function isPastIsoDate(date: string, now: Date = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date < todayIsoDate(now);
}

function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
}

/**
 * True when `person` is one of the names in `names` ("Marcos", "Marcos y Lucía", "Ana, José").
 * Case and accents are ignored; an empty person never matches.
 */
export function namesInclude(names: string, person: string): boolean {
  const me = normalizeName(person);
  if (!me) return false;
  return names.split(/,|\sy\s|\se\s|\//).some((name) => normalizeName(name) === me);
}
