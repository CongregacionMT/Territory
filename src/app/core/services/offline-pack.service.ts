import { Injectable, computed, signal } from '@angular/core';
import { environment } from '@environments/environment';

export interface OfflinePackFile {
  path: string;
  size: number;
  sha256: string;
}

export interface OfflinePackManifest {
  version: string;
  generatedAt: string;
  files: OfflinePackFile[];
}

export type OfflinePackStatus =
  | 'unsupported' // the browser cannot store it (no Cache Storage)
  | 'unavailable' // this congregation has no pack yet
  | 'none' // available but not downloaded on this device
  | 'downloading'
  | 'ready'
  | 'update-available'
  | 'error';

export const OFFLINE_CACHE_NAME = 'territory-offline-pack';
const INSTALLED_KEY = 'offline-pack-installed';

/**
 * Keeps the congregation's map pack (basemap, fonts, icons, territory KMLs) on the device.
 *
 * Downloaded files are read from the device from then on: nothing is fetched again until the
 * person taps "Actualizar", and an update only downloads the files whose content changed.
 */
@Injectable({ providedIn: 'root' })
export class OfflinePackService {
  readonly manifestPath = `assets/offline/${environment.congregationKey}/offline-pack.json`;

  private readonly _status = signal<OfflinePackStatus>('none');
  private readonly _progress = signal(0);
  private readonly _installed = signal<OfflinePackManifest | null>(readInstalled());

  readonly status = this._status.asReadonly();
  /** Download progress from 0 to 1. */
  readonly progress = this._progress.asReadonly();
  readonly installed = this._installed.asReadonly();
  readonly installedBytes = computed(() =>
    (this._installed()?.files ?? []).reduce((sum, file) => sum + file.size, 0),
  );
  readonly isReady = computed(() => {
    const status = this._status();
    return status === 'ready' || status === 'update-available';
  });

  constructor() {
    if (!supportsCacheStorage()) this._status.set('unsupported');
    else this._status.set(this._installed() ? 'ready' : 'none');
  }

  /** Downloads the pack, or only the files that changed since the installed version. */
  async download(): Promise<void> {
    if (this._status() === 'unsupported' || this._status() === 'downloading') return;
    this._status.set('downloading');
    this._progress.set(0);
    try {
      const manifest = await this.fetchManifest();
      if (!manifest) {
        this._status.set('unavailable');
        return;
      }
      await this.storeFiles(manifest);
      await this.requestPersistentStorage();
      this.saveInstalled(manifest);
      this._progress.set(1);
      this._status.set('ready');
    } catch (error) {
      console.error('[OfflinePack] Download failed:', error);
      this._status.set(this._installed() ? 'ready' : 'error');
      throw error;
    }
  }

  /** Folder of this congregation's pack, e.g. "assets/offline/wheelwright". */
  get packPath(): string {
    return this.manifestPath.slice(0, this.manifestPath.lastIndexOf('/'));
  }

  /**
   * The first time a map is shown with internet, the whole pack is kept on the device so maps
   * never need to load again. Runs quietly: a failure just means it will try next time.
   */
  ensureDownloaded(): void {
    if (this._status() !== 'none' || !navigator.onLine) return;
    this.download().catch(() => undefined);
  }

  /** Cheap check (only the small manifest): flags a newer version without downloading it. */
  async checkForUpdate(): Promise<boolean> {
    const installed = this._installed();
    if (!installed || this._status() === 'downloading') return false;
    try {
      const latest = await this.fetchManifest();
      const outdated = !!latest && latest.version !== installed.version;
      if (outdated) this._status.set('update-available');
      return outdated;
    } catch {
      return false; // offline or unreachable: keep using what is on the device
    }
  }

  async remove(): Promise<void> {
    if (supportsCacheStorage()) await caches.delete(OFFLINE_CACHE_NAME);
    this.saveInstalled(null);
    this._progress.set(0);
    this._status.set(supportsCacheStorage() ? 'none' : 'unsupported');
  }

  /** A pack file from the device, or undefined when it was not downloaded. */
  async match(path: string): Promise<Response | undefined> {
    if (!supportsCacheStorage() || !this._installed()) return undefined;
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    return cache.match(toUrl(path));
  }

  /** The pack file from the device when downloaded, otherwise from the network. */
  async fetchFile(path: string): Promise<Response> {
    const stored = await this.match(path);
    if (stored) return stored;
    const response = await fetch(toUrl(path));
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
    return response;
  }

  private async fetchManifest(): Promise<OfflinePackManifest | null> {
    const response = await fetch(toUrl(this.manifestPath), { cache: 'no-store' });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status} for the offline manifest`);
    return (await response.json()) as OfflinePackManifest;
  }

  private async storeFiles(manifest: OfflinePackManifest): Promise<void> {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const pending = await this.filesToDownload(cache, manifest);
    const total = pending.reduce((sum, file) => sum + file.size, 0) || 1;
    let done = 0;
    for (const file of pending) {
      const response = await fetch(toUrl(file.path), { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${file.path}`);
      await cache.put(toUrl(file.path), response);
      done += file.size;
      this._progress.set(Math.min(done / total, 0.99));
    }
    await this.deleteRemovedFiles(cache, manifest);
  }

  /** New files, files whose content changed, and files missing from the device. */
  private async filesToDownload(
    cache: Cache,
    manifest: OfflinePackManifest,
  ): Promise<OfflinePackFile[]> {
    const installed = new Map((this._installed()?.files ?? []).map((f) => [f.path, f.sha256]));
    const pending: OfflinePackFile[] = [];
    for (const file of manifest.files) {
      const unchanged = installed.get(file.path) === file.sha256;
      if (!unchanged || !(await cache.match(toUrl(file.path)))) pending.push(file);
    }
    return pending;
  }

  private async deleteRemovedFiles(cache: Cache, manifest: OfflinePackManifest): Promise<void> {
    const keep = new Set(manifest.files.map((f) => toUrl(f.path)));
    for (const request of await cache.keys()) {
      if (!keep.has(request.url)) await cache.delete(request);
    }
  }

  /** Asks the browser not to evict the pack when the device runs low on space. */
  private async requestPersistentStorage(): Promise<void> {
    try {
      await navigator.storage?.persist?.();
    } catch {
      // Not critical: the pack still works, the browser may just reclaim it under pressure.
    }
  }

  private saveInstalled(manifest: OfflinePackManifest | null): void {
    this._installed.set(manifest);
    try {
      if (manifest) localStorage.setItem(INSTALLED_KEY, JSON.stringify(manifest));
      else localStorage.removeItem(INSTALLED_KEY);
    } catch {
      // Storage blocked: the pack stays usable for this visit.
    }
  }
}

function supportsCacheStorage(): boolean {
  return typeof caches !== 'undefined';
}

function toUrl(path: string): string {
  return new URL(path, document.baseURI).href;
}

function readInstalled(): OfflinePackManifest | null {
  try {
    const stored = localStorage.getItem(INSTALLED_KEY);
    return stored ? (JSON.parse(stored) as OfflinePackManifest) : null;
  } catch {
    return null;
  }
}
