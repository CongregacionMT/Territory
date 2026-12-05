import { TestBed } from '@angular/core/testing';
import { MapPreferenceService } from './map-preference.service';

describe('MapPreferenceService', () => {
  const create = (): MapPreferenceService => {
    TestBed.resetTestingModule();
    return TestBed.inject(MapPreferenceService);
  };

  beforeEach(() => localStorage.clear());

  it('defaults to automatic: Google with internet, the saved map without it', () => {
    const service = create();

    expect(service.preference()).toBe('auto');
    expect(service.resolve(true)).toBe('google');
    expect(service.resolve(false)).toBe('offline');
  });

  it('honors a fixed choice whatever the connection', () => {
    const service = create();

    service.set('offline');
    expect(service.resolve(true)).toBe('offline');

    service.set('google');
    expect(service.resolve(false)).toBe('google');
  });

  it('remembers the choice and ignores a corrupted stored value', () => {
    create().set('offline');
    expect(create().preference()).toBe('offline');

    localStorage.setItem('map-preference', 'satellite');
    expect(create().preference()).toBe('auto');
  });

  it('keeps working when storage is blocked', () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const service = create();

    service.set('google');

    expect(service.preference()).toBe('google');
    setItem.mockRestore();
  });
});
