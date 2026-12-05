import { Injectable, signal } from '@angular/core';

/**
 * Which map a territory card shows:
 * - auto: Google's map with internet, the map saved on the phone without it (default)
 * - google: always Google's map
 * - offline: always the map saved on the phone
 */
export type MapPreference = 'auto' | 'google' | 'offline';

const STORAGE_KEY = 'map-preference';

const isPreference = (value: string | null): value is MapPreference =>
  value === 'auto' || value === 'google' || value === 'offline';

@Injectable({ providedIn: 'root' })
export class MapPreferenceService {
  private readonly _preference = signal<MapPreference>(read());
  readonly preference = this._preference.asReadonly();

  set(preference: MapPreference): void {
    this._preference.set(preference);
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage blocked: the choice lasts for this visit.
    }
  }

  /** The map to draw, given the preference and whether there is internet. */
  resolve(online: boolean): 'google' | 'offline' {
    const preference = this._preference();
    if (preference === 'auto') return online ? 'google' : 'offline';
    return preference;
  }
}

function read(): MapPreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isPreference(stored) ? stored : 'auto';
  } catch {
    return 'auto';
  }
}
