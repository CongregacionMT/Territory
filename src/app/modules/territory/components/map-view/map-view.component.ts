import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Renderer2,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { CardApplesData } from '@core/models/Card';
import { OfflinePackService } from '@core/services/offline-pack.service';
import { ResolvedTheme, ThemeService } from '@core/services/theme.service';
import {
  APPLE_FILL_LAYER,
  TERRITORY_SOURCE,
  buildBasemapStyle,
  territoryLayers,
} from './map-style';
import { prepareMapLibre } from './offline-protocol';
import {
  TerritoryFeatures,
  boundsOf,
  kmlToTerritoryFeatures,
  withAppleState,
} from './territory-geojson';

const MAPLIBRE_CSS = 'maplibre.css';
/** If the map has not loaded by then, show the error instead of "Cargando…" forever. */
const LOAD_TIMEOUT_MS = 20000;

/**
 * Territory map drawn from the offline pack: same map with or without internet.
 * Blocks ("Manzana N") are colored by the card's state and can be tapped to mark them.
 */
@Component({
  selector: 'app-map-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full">
      <div
        #map
        class="w-full h-[340px] md:h-[460px] rounded-xl overflow-hidden"
        role="region"
        aria-label="Mapa del territorio. Tocá una manzana para marcarla como hecha."
      ></div>
      @if (state() === 'loading') {
        <div
          class="absolute inset-0 flex items-center justify-center rounded-xl bg-surface-3 text-content-muted"
          role="status"
        >
          Cargando mapa…
        </div>
      }
      @if (state() === 'error') {
        <div
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 rounded-xl bg-surface-3 text-center"
          role="alert"
        >
          <p class="m-0 text-content">No se pudo mostrar el mapa.</p>
          <p class="m-0 text-sm text-content-muted">
            Si no tenés internet, descargá los mapas desde <strong>Más</strong> cuando vuelvas a
            tener conexión.
          </p>
        </div>
      }
    </div>
  `,
})
export class MapViewComponent {
  readonly kmlUrl = input.required<string>();
  readonly apples = input<readonly CardApplesData[]>([]);
  /** Name of the block the person tapped on the map ("Manzana 3"). */
  readonly appleToggled = output<string>();

  private readonly pack = inject(OfflinePackService);
  private readonly theme = inject(ThemeService);
  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('map');

  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');

  private map: MapLibreMap | null = null;
  private features: TerritoryFeatures | null = null;
  private pmtilesUrl = '';

  constructor() {
    afterNextRender(() => void this.init());
    effect(() => {
      const apples = this.apples();
      untracked(() => this.refreshApples(apples));
    });
    effect(() => {
      const theme = this.theme.resolvedTheme();
      untracked(() => this.applyTheme(theme));
    });
    inject(DestroyRef).onDestroy(() => this.map?.remove());
  }

  private async init(): Promise<void> {
    try {
      this.loadMapLibreCss();
      const [maplibre, pmtiles] = await Promise.all([import('maplibre-gl'), import('pmtiles')]);
      this.pmtilesUrl = await prepareMapLibre(
        maplibre,
        pmtiles,
        this.pack,
        `${this.pack.packPath}/basemap.pmtiles`,
      );
      const kmlText = await (await this.pack.fetchFile(this.kmlUrl())).text();
      this.features = kmlToTerritoryFeatures(kmlText);

      const theme = this.theme.resolvedTheme();
      const bounds = boundsOf(this.features);
      const map = new maplibre.Map({
        container: this.container().nativeElement,
        style: buildBasemapStyle({
          pmtilesUrl: this.pmtilesUrl,
          packPath: this.pack.packPath,
          theme,
        }),
        attributionControl: { compact: true },
        maxZoom: 19,
        ...(bounds ? { bounds, fitBoundsOptions: { padding: 32 } } : {}),
      });
      this.map = map;
      map.addControl(new maplibre.NavigationControl({ visualizePitch: false }), 'top-right');
      map.addControl(
        new maplibre.GeolocateControl({
          positionOptions: { enableHighAccuracy: true },
          trackUserLocation: true,
        }),
        'top-right',
      );
      // Also runs after a theme change replaces the style.
      map.on('style.load', () => this.addTerritory());
      map.on('click', APPLE_FILL_LAYER, (event: MapLayerMouseEvent) => this.onAppleClick(event));
      map.on('mouseenter', APPLE_FILL_LAYER, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', APPLE_FILL_LAYER, () => (map.getCanvas().style.cursor = ''));
      const timeout = setTimeout(() => this.fail('timeout'), LOAD_TIMEOUT_MS);
      map.once('load', () => {
        clearTimeout(timeout);
        this.state.set('ready');
        this.pack.ensureDownloaded();
      });
      map.on('error', (event) => {
        const message = event.error?.message ?? '';
        console.warn('[MapView]', message || event);
        // Missing tiles are harmless; a map engine that cannot start is not.
        if (this.state() === 'loading' && /worker/i.test(message)) {
          clearTimeout(timeout);
          this.fail(message);
        }
      });
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(reason: unknown): void {
    if (this.state() !== 'loading') return;
    console.error('[MapView] Could not show the map:', reason);
    this.state.set('error');
  }

  private addTerritory(): void {
    const map = this.map;
    const theme = this.theme.resolvedTheme();
    if (!map || !this.features || map.getSource(TERRITORY_SOURCE)) return;
    map.addSource(TERRITORY_SOURCE, {
      type: 'geojson',
      data: withAppleState(this.features, this.apples()),
    });
    for (const layer of territoryLayers(theme)) map.addLayer(layer);
  }

  private refreshApples(apples: readonly CardApplesData[]): void {
    const source = this.map?.getSource<GeoJSONSource>(TERRITORY_SOURCE);
    if (source && this.features) void source.setData(withAppleState(this.features, apples));
  }

  /** Switching light/dark redraws the basemap and the territory with that theme's colors. */
  private applyTheme(theme: ResolvedTheme): void {
    const map = this.map;
    if (!map || !this.pmtilesUrl) return;
    map.setStyle(
      buildBasemapStyle({ pmtilesUrl: this.pmtilesUrl, packPath: this.pack.packPath, theme }),
    );
  }

  private onAppleClick(event: MapLayerMouseEvent): void {
    const name = event.features?.[0]?.properties?.['name'] as string | undefined;
    if (name) this.appleToggled.emit(name);
  }

  /** The map stylesheet is a separate bundle (see angular.json), added only where a map is shown. */
  private loadMapLibreCss(): void {
    if (this.document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) return;
    const link = this.renderer.createElement('link') as HTMLLinkElement;
    this.renderer.setAttribute(link, 'rel', 'stylesheet');
    this.renderer.setAttribute(link, 'href', MAPLIBRE_CSS);
    this.renderer.appendChild(this.document.head, link);
  }
}
