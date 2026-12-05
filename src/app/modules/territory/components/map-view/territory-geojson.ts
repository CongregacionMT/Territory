import { kml } from '@tmcw/togeojson';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';
import { CardApplesData } from '@core/models/Card';

export type TerritoryFeatureKind = 'apple' | 'boundary' | 'point';

export interface TerritoryFeatureProps {
  kind: TerritoryFeatureKind;
  name: string;
  /** Short text drawn on the map: the block number for a "Manzana", empty otherwise. */
  label: string;
  checked: boolean;
}

export type TerritoryFeatures = FeatureCollection<Geometry, TerritoryFeatureProps>;

const APPLE = /^\s*manzana\s*(\d+)?/i;

/** Same block for "Manzana 3", "manzana 3 " and "MANZANA  3". */
export function normalizeAppleName(name: string): string {
  return name.trim().toLowerCase().replaceAll(/\s+/g, ' ');
}

function kindOf(geometry: Geometry, name: string): TerritoryFeatureKind {
  if (geometry.type === 'Point' || geometry.type === 'MultiPoint') return 'point';
  return APPLE.test(name) ? 'apple' : 'boundary';
}

/** Territory KML (Google My Maps export) as blocks, boundary and points. */
export function kmlToTerritoryFeatures(kmlText: string): TerritoryFeatures {
  const doc = new DOMParser().parseFromString(kmlText, 'text/xml');
  const raw = kml(doc);
  const features: Feature<Geometry, TerritoryFeatureProps>[] = [];
  for (const feature of raw.features) {
    if (!feature.geometry) continue;
    const name = String(feature.properties?.['name'] ?? '').trim();
    const kind = kindOf(feature.geometry, name);
    const number = APPLE.exec(name)?.[1] ?? '';
    features.push({
      type: 'Feature',
      geometry: feature.geometry,
      properties: { kind, name, label: kind === 'apple' ? number : '', checked: false },
    });
  }
  return { type: 'FeatureCollection', features };
}

/** Marks the blocks that are already done in the card, matching them by name. */
export function withAppleState(
  features: TerritoryFeatures,
  apples: readonly CardApplesData[],
): TerritoryFeatures {
  const done = new Set(
    apples.filter((a) => a.checked && a.name).map((a) => normalizeAppleName(a.name ?? '')),
  );
  return {
    type: 'FeatureCollection',
    features: features.features.map((f) => ({
      ...f,
      properties: {
        ...f.properties,
        checked: f.properties.kind === 'apple' && done.has(normalizeAppleName(f.properties.name)),
      },
    })),
  };
}

function collectPositions(geometry: Geometry, out: Position[]): void {
  switch (geometry.type) {
    case 'Point':
      out.push(geometry.coordinates);
      break;
    case 'MultiPoint':
    case 'LineString':
      out.push(...geometry.coordinates);
      break;
    case 'MultiLineString':
    case 'Polygon':
      geometry.coordinates.forEach((ring) => out.push(...ring));
      break;
    case 'MultiPolygon':
      geometry.coordinates.forEach((poly) => poly.forEach((ring) => out.push(...ring)));
      break;
    case 'GeometryCollection':
      geometry.geometries.forEach((g) => collectPositions(g, out));
      break;
  }
}

/** [[west, south], [east, north]] of everything drawn, or null when there is nothing. */
export function boundsOf(features: TerritoryFeatures): [[number, number], [number, number]] | null {
  const positions: Position[] = [];
  features.features.forEach((f) => collectPositions(f.geometry, positions));
  if (positions.length === 0) return null;
  const lngs = positions.map((p) => p[0]);
  const lats = positions.map((p) => p[1]);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}
