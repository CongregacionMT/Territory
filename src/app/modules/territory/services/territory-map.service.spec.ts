import { TestBed } from '@angular/core/testing';
import { GoogleMapsLoaderService } from './google-maps-loader.service';
import { TerritoryMapKmlService } from './territory-map-kml.service';
import { TerritoryMapService } from './territory-map.service';
import { UserLocationService } from './user-location.service';

describe('TerritoryMapService.destroy', () => {
  const kmlDestroy = vi.fn();
  const locationDestroy = vi.fn();
  let service: TerritoryMapService;

  beforeEach(() => {
    kmlDestroy.mockReset();
    locationDestroy.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: GoogleMapsLoaderService, useValue: {} },
        { provide: TerritoryMapKmlService, useValue: { destroy: kmlDestroy } },
        { provide: UserLocationService, useValue: { destroy: locationDestroy } },
      ],
    });
    service = TestBed.inject(TerritoryMapService);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('cleans up the location, the KML layer and the marker', () => {
    const marker = { map: {} };
    (service as unknown as { userLocationMarker: unknown }).userLocationMarker = marker;

    service.destroy();

    expect(locationDestroy).toHaveBeenCalled();
    expect(kmlDestroy).toHaveBeenCalled();
    expect(marker.map).toBeNull();
    expect(service.isMapLoaded()).toBe(false);
  });

  it('does not throw when Google fails during cleanup (e.g. the connection dropped)', () => {
    kmlDestroy.mockImplementation(() => {
      throw new TypeError("Cannot read properties of undefined (reading 'getRootNode')");
    });
    const marker = {
      set map(_value: unknown) {
        throw new TypeError("Cannot read properties of undefined (reading 'getRootNode')");
      },
    };
    (service as unknown as { userLocationMarker: unknown }).userLocationMarker = marker;

    expect(() => service.destroy()).not.toThrow();
    expect(locationDestroy).toHaveBeenCalled();
  });
});
