import { describe, expect, it } from 'vitest';
import { parseTime24 } from './time-input.utils';

describe('parseTime24', () => {
  it.each([
    ['9', '09:00'],
    ['17', '17:00'],
    ['930', '09:30'],
    ['1730', '17:30'],
    ['9:30', '09:30'],
    ['9.30', '09:30'],
    [' 18:45 hs ', '18:45'],
    ['0', '00:00'],
  ])('reads "%s" as %s', (typed, expected) => {
    expect(parseTime24(typed)).toBe(expected);
  });

  it.each(['', '24', '12:60', '9:5', '9 pm', 'abc', '12345'])('rejects "%s"', (typed) => {
    expect(parseTime24(typed)).toBeNull();
  });
});
