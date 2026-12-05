import { Injectable } from '@angular/core';

const STORAGE_KEY = 'salidasGroup';

/**
 * Remembers the group a person last looked at, so Salidas opens straight on it
 * (the first group when there is none). Stored per device.
 */
@Injectable({ providedIn: 'root' })
export class LastGroupService {
  /** The remembered group number as text ('0' = general departures), or null. */
  get(): string | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored !== null && /^\d+$/.test(stored) ? stored : null;
    } catch {
      return null;
    }
  }

  set(group: string): void {
    if (!/^\d+$/.test(group)) return;
    try {
      localStorage.setItem(STORAGE_KEY, group);
    } catch {
      // Storage can be blocked; Salidas then simply opens on the first group.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  }
}
