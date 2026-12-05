import { layers, namedFlavor } from '@protomaps/basemaps';
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { ResolvedTheme } from '@core/services/theme.service';

/** Map assets live in the offline pack and are read through this protocol (see offline-protocol). */
export const OFFLINE_PROTOCOL = 'offline';

export const TERRITORY_SOURCE = 'territory';
export const APPLE_FILL_LAYER = 'territory-apple-fill';

/** Token colors per theme (same values as src/styles/_tokens.scss). */
const COLORS: Record<
  ResolvedTheme,
  { done: string; todo: string; boundary: string; text: string; halo: string }
> = {
  light: {
    done: '#065f46',
    todo: '#0369a1',
    boundary: '#b45309',
    text: '#0f172a',
    halo: '#ffffff',
  },
  dark: { done: '#34d399', todo: '#38bdf8', boundary: '#fbbf24', text: '#f1f5f9', halo: '#0f172a' },
};

export interface BasemapStyleOptions {
  /** pmtiles:// URL of the basemap. */
  pmtilesUrl: string;
  /** Pack folder, e.g. "assets/offline/wheelwright". */
  packPath: string;
  theme: ResolvedTheme;
}

export function buildBasemapStyle({
  pmtilesUrl,
  packPath,
  theme,
}: BasemapStyleOptions): StyleSpecification {
  return {
    version: 8,
    glyphs: `${OFFLINE_PROTOCOL}://${packPath}/glyphs/{fontstack}/{range}.pbf`,
    sprite: `${OFFLINE_PROTOCOL}://${packPath}/sprites/${theme}`,
    sources: {
      protomaps: {
        type: 'vector',
        url: pmtilesUrl,
        attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    },
    layers: layers('protomaps', namedFlavor(theme), { lang: 'es' }),
  };
}

/** Layers that draw the territory: done blocks filled in green, pending ones in blue. */
export function territoryLayers(theme: ResolvedTheme): LayerSpecification[] {
  const c = COLORS[theme];
  const isApple = ['==', ['get', 'kind'], 'apple'];
  const isDone = ['==', ['get', 'checked'], true];
  return [
    {
      id: APPLE_FILL_LAYER,
      type: 'fill',
      source: TERRITORY_SOURCE,
      filter: isApple,
      paint: {
        'fill-color': ['case', isDone, c.done, c.todo],
        'fill-opacity': ['case', isDone, 0.45, 0.18],
      },
    },
    {
      id: 'territory-apple-line',
      type: 'line',
      source: TERRITORY_SOURCE,
      filter: isApple,
      paint: { 'line-color': ['case', isDone, c.done, c.todo], 'line-width': 2 },
    },
    {
      id: 'territory-boundary',
      type: 'line',
      source: TERRITORY_SOURCE,
      filter: ['==', ['get', 'kind'], 'boundary'],
      paint: { 'line-color': c.boundary, 'line-width': 3.5 },
    },
    {
      id: 'territory-points',
      type: 'circle',
      source: TERRITORY_SOURCE,
      filter: ['==', ['get', 'kind'], 'point'],
      paint: {
        'circle-radius': 6,
        'circle-color': c.boundary,
        'circle-stroke-color': c.halo,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'territory-apple-label',
      type: 'symbol',
      source: TERRITORY_SOURCE,
      filter: isApple,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': ['Noto Sans Medium'],
        'text-size': 15,
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 2 },
    },
  ] as LayerSpecification[];
}
