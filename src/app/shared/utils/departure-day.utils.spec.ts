import {
  departureSortKey,
  friendlyDay,
  relativeDay,
  territoryRoute,
  weekdayAndDay,
} from './departure-day.utils';

describe('departure day labels', () => {
  const thursday = new Date(2026, 10, 26, 12, 0); // Thu 26 Nov 2026

  it('names today and tomorrow', () => {
    expect(relativeDay('2026-11-26', thursday)).toBe('Hoy');
    expect(relativeDay('2026-11-27', thursday)).toBe('Mañana');
    expect(relativeDay('2026-11-28', thursday)).toBeNull();
    expect(relativeDay('2026-11-25', thursday)).toBeNull();
  });

  it('handles the change of month', () => {
    expect(relativeDay('2026-12-01', new Date(2026, 10, 30, 12))).toBe('Mañana');
  });

  it('builds "Hoy · Jueves 26" and plain days', () => {
    expect(friendlyDay('2026-11-26', thursday)).toBe('Hoy · Jueves 26');
    expect(friendlyDay('2026-11-27', thursday)).toBe('Mañana · Viernes 27');
    expect(weekdayAndDay('2026-11-29')).toBe('Domingo 29');
  });

  it('sorts by date and then by time', () => {
    const keys = [
      departureSortKey('2026-11-27', '18:00'),
      departureSortKey('2026-11-27', '9:30'),
      departureSortKey('2026-11-26', '20:00'),
    ].sort((a, b) => a.localeCompare(b));

    expect(keys).toEqual(['2026-11-26 20:00', '2026-11-27 09:30', '2026-11-27 18:00']);
  });

  it('builds the territory route from the departure locality', () => {
    expect(territoryRoute('unknown-place', 'N°17')).toBe('/territorios/unknown-place-17');
  });
});
