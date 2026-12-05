import { describe, expect, it } from 'vitest';
import { User } from '@core/models/User';
import {
  buildCardReminderWhatsAppUrl,
  buildTerritoryCardUrl,
  extractFirstName,
  findUserPhoneForDriver,
  formatReminderDay,
  sanitizePhoneForWhatsApp,
} from './card-reminder.utils';

describe('card-reminder.utils', () => {
  it('sanitizes phone numbers to digits only', () => {
    expect(sanitizePhoneForWhatsApp('+54 9 2473 12-3456')).toBe('5492473123456');
    expect(sanitizePhoneForWhatsApp('   ')).toBe('');
  });

  it('extracts only the first name and normalizes casing', () => {
    expect(extractFirstName('Juan Pérez')).toBe('Juan');
    expect(extractFirstName('  MARÍA del Carmen  ')).toBe('María');
    expect(extractFirstName('')).toBe('');
  });

  it('matches driver name against users with a phone number', () => {
    const users: User[] = [
      { user: 'jperez', displayName: 'Juan Pérez', phone: '+54 9 2473 111222' },
      { user: 'mlopez', displayName: 'María López', phone: '' },
    ];

    expect(findUserPhoneForDriver(users, 'Juan Pérez')).toEqual({
      phone: '5492473111222',
      displayName: 'Juan Pérez',
    });
    expect(findUserPhoneForDriver(users, 'María López')).toBeNull();
    expect(findUserPhoneForDriver(users, 'Desconocido')).toBeNull();
  });

  it('formats YYYY-MM-DD as lowercase weekday, day without leading zero, and month name', () => {
    expect(formatReminderDay('2026-12-01')).toBe('martes 1 de diciembre');
    expect(formatReminderDay('2026-11-27')).toBe('viernes 27 de noviembre');
  });

  it('builds the direct territory card URL with query params', () => {
    expect(
      buildTerritoryCardUrl(
        'https://app.example.com',
        'wheelwright',
        ['17'],
        'dep-1',
        '2026-11-23',
      ),
    ).toBe(
      'https://app.example.com/territorios/TerritorioW-17?departureId=dep-1&weekId=2026-11-23',
    );
  });

  it('builds the WhatsApp reminder URL using only the first name and no emojis', () => {
    const waUrl = buildCardReminderWhatsAppUrl({
      phone: '+54 9 2473 111222',
      driverName: 'Juan Pérez',
      territories: ['17'],
      date: '2026-11-27',
      location: 'wheelwright',
      departureId: 'dep-1',
      weekId: '2026-11-23',
      origin: 'https://app.example.com',
    });

    expect(waUrl.startsWith('https://wa.me/5492473111222?text=')).toBe(true);
    const decoded = decodeURIComponent(waUrl.split('?text=')[1]);
    expect(decoded).toBe(
      [
        'Hola Juan, buen día.',
        'Te escribo para recordarte que quedó pendiente el envío de la tarjeta del territorio 17 correspondiente al viernes 27 de noviembre.',
        'Podés completarla y enviarla desde este enlace:\nhttps://app.example.com/territorios/TerritorioW-17?departureId=dep-1&weekId=2026-11-23',
        '¡Muchas gracias!',
      ].join('\n\n'),
    );
    expect(decoded).not.toContain('Pérez');
  });
});
