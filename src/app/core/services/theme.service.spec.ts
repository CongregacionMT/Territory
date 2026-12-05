import { TestBed } from '@angular/core/testing';
import { DEFAULT_THEME_PREFERENCE, ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;

  const createService = (): ThemeService => {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  };

  beforeEach(() => {
    localStorage.clear();
    root.removeAttribute('data-theme');
  });

  it('defaults to the dark theme and applies it to <html>', () => {
    const service = createService();

    expect(DEFAULT_THEME_PREFERENCE).toBe('dark');
    expect(service.resolvedTheme()).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
  });

  it('applies and persists an explicit light preference', () => {
    const service = createService();

    service.setPreference('light');
    TestBed.tick();

    expect(root.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('theme-preference')).toBe('light');
  });

  it('restores a stored preference on startup', () => {
    localStorage.setItem('theme-preference', 'light');

    const service = createService();

    expect(service.preference()).toBe('light');
    expect(root.getAttribute('data-theme')).toBe('light');
  });

  it('ignores an invalid stored value', () => {
    localStorage.setItem('theme-preference', 'purple');

    const service = createService();

    expect(service.preference()).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it('follows the operating system when the preference is "system"', () => {
    const service = createService();

    service.setPreference('system');
    TestBed.tick();

    // The test setup reports prefers-color-scheme: dark as not matching, so "system" resolves to light.
    expect(service.resolvedTheme()).toBe('light');
    expect(root.getAttribute('data-theme')).toBe('light');
  });

  it('keeps working when storage throws', () => {
    const service = createService();
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => service.setPreference('light')).not.toThrow();
    expect(service.preference()).toBe('light');
    setItem.mockRestore();
  });
});
