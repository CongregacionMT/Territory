import { weekdayIndex, weekdayName, weekOrder } from './weekday.utils';

describe('weekday utils', () => {
  it('reads the day of the week from a date or a name, ignoring case and accents', () => {
    expect(weekdayIndex('2026-11-26')).toBe(4);
    expect(weekdayIndex('miercoles')).toBe(3);
    expect(weekdayName('2020-01-04')).toBe('Sábado');
    expect(weekdayName('sábado')).toBe('Sábado');
  });

  it('leaves an unknown value as it is and sorts it last', () => {
    expect(weekdayName('A confirmar')).toBe('A confirmar');
    expect(weekOrder('A confirmar')).toBe(7);
  });

  it('starts the week on Monday', () => {
    expect(weekOrder('Lunes')).toBe(0);
    expect(weekOrder('Domingo')).toBe(6);
  });
});
