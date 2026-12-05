import { TestBed } from '@angular/core/testing';
import {
  OFFLINE_CACHE_NAME,
  OfflinePackManifest,
  OfflinePackService,
} from './offline-pack.service';

/** Minimal in-memory Cache Storage. */
class FakeCache {
  readonly store = new Map<string, string>();
  match(url: string): Promise<Response | undefined> {
    return Promise.resolve(this.store.has(url) ? new Response(this.store.get(url)) : undefined);
  }
  async put(url: string, response: Response): Promise<void> {
    this.store.set(url, await response.text());
  }
  keys(): Promise<Request[]> {
    return Promise.resolve([...this.store.keys()].map((url) => ({ url }) as Request));
  }
  delete(request: Request | string): Promise<boolean> {
    return Promise.resolve(this.store.delete(typeof request === 'string' ? request : request.url));
  }
}

describe('OfflinePackService', () => {
  const cache = new FakeCache();
  let server: Record<string, string>;
  let requested: string[];
  let manifestStatus: number;

  const manifest = (version: string, files: [string, string][]): OfflinePackManifest => ({
    version,
    generatedAt: '2026-11-22T00:00:00Z',
    files: files.map(([path, sha256]) => ({ path, sha256, size: 100 })),
  });
  const url = (path: string): string => new URL(path, document.baseURI).href;

  const publish = (m: OfflinePackManifest): void => {
    server = {};
    for (const f of m.files) server[url(f.path)] = `content of ${f.path} (${f.sha256})`;
    server['manifest'] = JSON.stringify(m);
  };

  const create = (): OfflinePackService => {
    TestBed.resetTestingModule();
    return TestBed.inject(OfflinePackService);
  };

  beforeEach(() => {
    localStorage.clear();
    cache.store.clear();
    requested = [];
    manifestStatus = 200;
    vi.stubGlobal('caches', {
      open: vi.fn(() => Promise.resolve(cache)),
      delete: vi.fn((name: string) => {
        expect(name).toBe(OFFLINE_CACHE_NAME);
        cache.store.clear();
        return Promise.resolve(true);
      }),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string) => {
        if (input.endsWith('offline-pack.json')) {
          return Promise.resolve(
            new Response(manifestStatus === 200 ? server['manifest'] : '', {
              status: manifestStatus,
            }),
          );
        }
        requested.push(input);
        return Promise.resolve(
          server[input] !== undefined
            ? new Response(server[input])
            : new Response('', { status: 404 }),
        );
      }),
    );
    publish(
      manifest('v1', [
        ['assets/offline/x/basemap.pmtiles', 'a'],
        ['assets/maps/x/T-1.kml', 'b'],
      ]),
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('starts as "not downloaded" on a new device', () => {
    expect(create().status()).toBe('none');
  });

  it('downloads every file, keeps it on the device and remembers the version', async () => {
    const service = create();

    await service.download();

    expect(service.status()).toBe('ready');
    expect(service.progress()).toBe(1);
    expect(service.installed()?.version).toBe('v1');
    expect(requested).toHaveLength(2);
    expect(await (await service.match('assets/maps/x/T-1.kml'))?.text()).toContain('T-1.kml');
  });

  it('reads from the device afterwards, without downloading again', async () => {
    await create().download();
    requested = [];

    const service = create();
    const response = await service.fetchFile('assets/offline/x/basemap.pmtiles');

    expect(service.status()).toBe('ready');
    expect(await response.text()).toContain('basemap');
    expect(requested).toHaveLength(0);
  });

  it('flags a newer version without downloading it', async () => {
    const service = create();
    await service.download();
    requested = [];
    publish(
      manifest('v2', [
        ['assets/offline/x/basemap.pmtiles', 'a'],
        ['assets/maps/x/T-1.kml', 'CHANGED'],
      ]),
    );

    expect(await service.checkForUpdate()).toBe(true);
    expect(service.status()).toBe('update-available');
    expect(requested).toHaveLength(0);
  });

  it('updates only the files that changed and drops the ones that were removed', async () => {
    const service = create();
    await service.download();
    requested = [];
    publish(
      manifest('v2', [
        ['assets/maps/x/T-1.kml', 'CHANGED'],
        ['assets/maps/x/T-2.kml', 'new'],
      ]),
    );

    await service.download();

    expect(requested.map((r) => r.split('/').pop())).toEqual(['T-1.kml', 'T-2.kml']);
    expect(await service.match('assets/offline/x/basemap.pmtiles')).toBeUndefined();
    expect(service.installed()?.version).toBe('v2');
  });

  it('keeps using the installed pack when the update check fails offline', async () => {
    const service = create();
    await service.download();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );

    expect(await service.checkForUpdate()).toBe(false);
    expect(service.status()).toBe('ready');
  });

  it('says the pack is unavailable when the congregation has none', async () => {
    manifestStatus = 404;
    const service = create();

    await service.download();

    expect(service.status()).toBe('unavailable');
  });

  it('returns to the previous state and reports the error when a file fails', async () => {
    delete server[url('assets/maps/x/T-1.kml')];
    const service = create();

    await expect(service.download()).rejects.toThrow('HTTP 404');
    expect(service.status()).toBe('error');
    expect(service.installed()).toBeNull();
  });

  it('deletes everything from the device', async () => {
    const service = create();
    await service.download();

    await service.remove();

    expect(service.status()).toBe('none');
    expect(service.installed()).toBeNull();
    expect(cache.store.size).toBe(0);
  });

  it('reports when the browser cannot store files', () => {
    vi.stubGlobal('caches', undefined);

    expect(create().status()).toBe('unsupported');
  });
});
