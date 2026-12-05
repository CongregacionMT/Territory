import { readFileSync } from 'node:fs';
import {
  boundsOf,
  kmlToTerritoryFeatures,
  normalizeAppleName,
  withAppleState,
} from './territory-geojson';

const KML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
  <Placemark><name>Territorio N°1</name><Polygon><outerBoundaryIs><LinearRing><coordinates>
    -61.22,-33.79,0 -61.21,-33.79,0 -61.21,-33.80,0 -61.22,-33.79,0
  </coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
  <Placemark><name>Manzana 1</name><Polygon><outerBoundaryIs><LinearRing><coordinates>
    -61.219,-33.791,0 -61.218,-33.791,0 -61.218,-33.792,0 -61.219,-33.791,0
  </coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
  <Placemark><name>manzana  2 </name><Polygon><outerBoundaryIs><LinearRing><coordinates>
    -61.217,-33.791,0 -61.216,-33.791,0 -61.216,-33.792,0 -61.217,-33.791,0
  </coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
  <Placemark><name>Familia Falcón</name><Point><coordinates>-61.215,-33.795,0</coordinates></Point></Placemark>
</Document></kml>`;

describe('territory GeoJSON', () => {
  it('classifies blocks, the territory boundary and points', () => {
    const fc = kmlToTerritoryFeatures(KML);

    expect(fc.features.map((f) => [f.properties.kind, f.properties.label])).toEqual([
      ['boundary', ''],
      ['apple', '1'],
      ['apple', '2'],
      ['point', ''],
    ]);
  });

  it('marks the blocks done in the card, ignoring case and extra spaces', () => {
    const fc = withAppleState(kmlToTerritoryFeatures(KML), [
      { name: 'Manzana 1', checked: false },
      { name: 'Manzana 2', checked: true },
    ]);

    expect(fc.features.map((f) => f.properties.checked)).toEqual([false, false, true, false]);
  });

  it('normalizes block names', () => {
    expect(normalizeAppleName('  MANZANA   3 ')).toBe('manzana 3');
  });

  it('computes the area to show', () => {
    expect(boundsOf(kmlToTerritoryFeatures(KML))).toEqual([
      [-61.22, -33.8],
      [-61.21, -33.79],
    ]);
  });

  it('has no area for an empty KML', () => {
    expect(boundsOf(kmlToTerritoryFeatures('<kml><Document></Document></kml>'))).toBeNull();
  });

  it('reads a real territory of Wheelwright: its blocks match the cards ("Manzana N")', () => {
    const text = readFileSync('src/assets/maps/wheelwright/TerritorioW-1.kml', 'utf8');
    const apples = kmlToTerritoryFeatures(text).features.filter(
      (f) => f.properties.kind === 'apple',
    );

    expect(apples.length).toBeGreaterThan(0);
    for (const apple of apples) expect(apple.properties.name).toMatch(/^Manzana \d+$/);
  });
});
