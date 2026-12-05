const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function plain(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
}

/** 0 (Sunday) to 6 from a YYYY-MM-DD date or a weekday name; -1 when it is neither. */
export function weekdayIndex(value: string): number {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00`).getDay();
  return WEEKDAYS.findIndex((day) => plain(day) === plain(value ?? ''));
}

/** "Jueves" from a date or a weekday name; anything else is returned as it is. */
export function weekdayName(value: string): string {
  return WEEKDAYS[weekdayIndex(value)] ?? value;
}

/** Position in a week that starts on Monday; unknown values go last. */
export function weekOrder(value: string): number {
  const index = weekdayIndex(value);
  return index === -1 ? 7 : (index + 6) % 7;
}
