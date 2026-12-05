import {
  headerClassesFor,
  isPastIsoDate,
  namesInclude,
  timePillClassesFor,
  todayIsoDate,
} from './day-card.utils';

describe('day card rules', () => {
  const now = new Date(2026, 10, 26, 12, 0); // 26 Nov 2026

  it('uses dark text on amber and white on every other color', () => {
    expect(headerClassesFor('warning')).toBe('bg-amber-400 text-slate-900');
    for (const color of ['primary', 'success', 'danger', 'info', 'secondary', 'desconocido']) {
      expect(headerClassesFor(color)).toContain('text-white');
    }
  });

  it('lightens the time pill only on amber', () => {
    expect(timePillClassesFor('warning')).toBe('bg-slate-900/10');
    expect(timePillClassesFor('primary')).toBe('bg-black/20');
  });

  it('formats today as YYYY-MM-DD with padding', () => {
    expect(todayIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('treats only real dates before today as past', () => {
    expect(isPastIsoDate('2026-11-25', now)).toBe(true);
    expect(isPastIsoDate('2026-11-26', now)).toBe(false);
    expect(isPastIsoDate('2026-11-27', now)).toBe(false);
    expect(isPastIsoDate('Lunes', now)).toBe(false);
  });

  describe('namesInclude', () => {
    it('finds a person in a single name or a pair, ignoring case and accents', () => {
      expect(namesInclude('Lucía', 'lucia')).toBe(true);
      expect(namesInclude('Marcos y Lucía', 'LUCÍA')).toBe(true);
      expect(namesInclude('Ana, José', 'jose')).toBe(true);
      expect(namesInclude('Ana / José', 'ana')).toBe(true);
    });

    it('does not match partial names, other people or an empty person', () => {
      expect(namesInclude('Lucía Pérez', 'lucía')).toBe(false);
      expect(namesInclude('Marcos', 'lucía')).toBe(false);
      expect(namesInclude('Lucía', '')).toBe(false);
    });
  });
});
