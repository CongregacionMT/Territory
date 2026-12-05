import type { OfflinePackService } from '@core/services/offline-pack.service';
import { OFFLINE_PROTOCOL } from './map-style';

type MapLibre = typeof import('maplibre-gl');
type PMTilesLib = typeof import('pmtiles');

/** Copied to the site root by angular.json. */
const WORKER_FILE = 'maplibre-gl-worker.mjs';

let offlineRegistered = false;
let pmtilesProtocol: InstanceType<PMTilesLib['Protocol']> | null = null;
const loadedBasemaps = new Map<string, Promise<string>>();

/**
 * Serves offline://<pack path> requests (fonts, icons) from the device, falling back to the
 * network when the pack is not downloaded yet.
 */
function registerOfflineProtocol(maplibre: MapLibre, pack: OfflinePackService): void {
  if (offlineRegistered) return;
  offlineRegistered = true;
  maplibre.addProtocol(OFFLINE_PROTOCOL, async (params) => {
    const path = decodeURIComponent(params.url.slice(`${OFFLINE_PROTOCOL}://`.length));
    const response = await pack.fetchFile(path);
    if (params.type === 'json') return { data: (await response.json()) as object };
    return { data: await response.arrayBuffer() };
  });
}

/**
 * Loads the basemap from the pack (device first, network otherwise) and returns its pmtiles://
 * URL. The archive is read once per visit and kept in memory.
 */
export function prepareMapLibre(
  maplibre: MapLibre,
  pmtiles: PMTilesLib,
  pack: OfflinePackService,
  basemapPath: string,
): Promise<string> {
  // The exact URL the service worker stores. MapLibre's default adds "?v=<version>", which is
  // not found in the cache without internet (the service worker already versions files by content).
  maplibre.setWorkerUrl(new URL(WORKER_FILE, document.baseURI).href);
  registerOfflineProtocol(maplibre, pack);
  if (!pmtilesProtocol) {
    pmtilesProtocol = new pmtiles.Protocol();
    maplibre.addProtocol('pmtiles', pmtilesProtocol.tile);
  }
  const protocol = pmtilesProtocol;
  let loading = loadedBasemaps.get(basemapPath);
  if (!loading) {
    loading = (async (): Promise<string> => {
      const blob = await (await pack.fetchFile(basemapPath)).blob();
      const key = basemapPath.replaceAll('/', '_');
      protocol.add(new pmtiles.PMTiles(new pmtiles.FileSource(new File([blob], key))));
      return `pmtiles://${key}`;
    })();
    loading.catch(() => loadedBasemaps.delete(basemapPath));
    loadedBasemaps.set(basemapPath, loading);
  }
  return loading;
}
