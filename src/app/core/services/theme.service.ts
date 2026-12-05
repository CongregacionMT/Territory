import { DOCUMENT } from '@angular/common';
import { Injectable, RendererFactory2, computed, effect, inject, signal } from '@angular/core';
import { Meta } from '@angular/platform-browser';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'theme-preference';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Dark stays the default until every screen uses the semantic color tokens.
 * Switch this to 'system' once the screen migration (plan A4) is done.
 */
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark';

const BROWSER_CHROME_COLOR: Record<ResolvedTheme, string> = {
  dark: '#0f172a',
  light: '#f8fafc',
};

const isThemePreference = (value: string | null): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly renderer = inject(RendererFactory2).createRenderer(null, null);

  private readonly systemPrefersDark = signal(false);

  readonly preference = signal<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  readonly resolvedTheme = computed<ResolvedTheme>(() => {
    const preference = this.preference();
    if (preference === 'system') return this.systemPrefersDark() ? 'dark' : 'light';
    return preference;
  });

  constructor() {
    this.preference.set(this.readStoredPreference());
    this.watchSystemTheme();
    effect(() => this.applyTheme(this.resolvedTheme()));
  }

  setPreference(preference: ThemePreference): void {
    this.preference.set(preference);
    this.storePreference(preference);
  }

  private applyTheme(theme: ResolvedTheme): void {
    this.renderer.setAttribute(this.document.documentElement, 'data-theme', theme);
    this.meta.updateTag({ name: 'theme-color', content: BROWSER_CHROME_COLOR[theme] });
  }

  private watchSystemTheme(): void {
    const query = this.document.defaultView?.matchMedia(DARK_QUERY);
    if (!query) return;
    this.systemPrefersDark.set(query.matches);
    query.addEventListener('change', (event) => this.systemPrefersDark.set(event.matches));
  }

  private readStoredPreference(): ThemePreference {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return isThemePreference(stored) ? stored : DEFAULT_THEME_PREFERENCE;
    } catch {
      return DEFAULT_THEME_PREFERENCE;
    }
  }

  private storePreference(preference: ThemePreference): void {
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage can be blocked (private mode); the preference then lasts for the session only.
    }
  }
}
