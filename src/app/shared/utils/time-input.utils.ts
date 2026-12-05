/** Hours alone ("9"), compact ("930", "1730") or separated ("9:30", "9.30", "9 30"). */
const TIME_PATTERN = /^(\d{1,2})(?:[:. h]?(\d{2}))?(?:\s*hs?)?$/i;

/** Normalizes what was typed into a 24-hour "HH:mm". Returns null when it is not a valid time. */
export function parseTime24(text: string): string | null {
  const match = TIME_PATTERN.exec(text.trim());
  if (!match) return null;

  const [, hours, minutes = '00'] = match;
  if (Number(hours) > 23 || Number(minutes) > 59) return null;

  return `${hours.padStart(2, '0')}:${minutes}`;
}
