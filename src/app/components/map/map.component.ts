import {
  Component,
  AfterViewInit,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  Input,
  Output,
  EventEmitter,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MarkerData } from '../../models/marker.model';

declare const L: any;

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [],
  templateUrl: './map.component.html',
  styleUrl: './map.component.css',
})
export class MapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapEl') mapEl!: ElementRef<HTMLDivElement>;

  @Input() markers: MarkerData[] = [];
  @Input() addMode = false;

  @Output() markerClicked = new EventEmitter<MarkerData>();
  @Output() mapPointClicked = new EventEmitter<{ lat: number; lng: number }>();

  private platformId = inject(PLATFORM_ID);
  private map: any = null;
  private leafletMarkers = new Map<string, any>();

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.tryInitMap();
    }
  }

  /** Retries until Leaflet's global L is available (CDN may still be loading) */
  private tryInitMap(attempts = 0): void {
    if ((globalThis as Record<string, unknown>)['L'] === undefined) {
      if (attempts < 20) {
        setTimeout(() => this.tryInitMap(attempts + 1), 100);
      } else {
        console.error('Culture Memorial: Leaflet failed to load after 2s.');
      }
      return;
    }
    this.initMap();
    this.renderMarkers();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map) return;
    if (changes['markers']) {
      this.renderMarkers();
    }
    if (changes['addMode']) {
      this.setCursor();
    }
  }

  private initMap(): void {
    this.map = L.map(this.mapEl.nativeElement, {
      center: [40.7128, -74.006],
      zoom: 11,
      zoomControl: false,
    });

    // CartoDB Positron — clean light-gray tiles, no API key required.
    // To switch styles, replace the URL below (see map.component.css for CSS filter options).
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(this.map);

    L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    this.map.on('click', (e: any) => {
      if (this.addMode) {
        this.mapPointClicked.emit({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    // Force Leaflet to recalculate container size after Angular renders
    setTimeout(() => this.map.invalidateSize(), 0);
  }

  private makePinIcon(color: string): any {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
        <defs>
          <filter id="pin-shadow" x="-30%" y="-20%" width="160%" height="160%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(0,0,0,0.35)"/>
          </filter>
        </defs>
        <path d="M18 0C8.059 0 0 8.059 0 18c0 13.5 18 30 18 30S36 31.5 36 18C36 8.059 27.941 0 18 0z"
              fill="${color}" filter="url(#pin-shadow)"/>
        <circle cx="18" cy="18" r="9" fill="rgba(255,255,255,0.88)"/>
        <circle cx="18" cy="18" r="5" fill="${color}"/>
      </svg>`;

    return L.divIcon({
      html: `<div class="cm-pin">${svg}</div>`,
      className: '',
      iconSize: [36, 48],
      iconAnchor: [18, 48],
      popupAnchor: [0, -50],
    });
  }

  private renderMarkers(): void {
    if (!this.map) return;

    // remove stale markers
    this.leafletMarkers.forEach(m => m.remove());
    this.leafletMarkers.clear();

    this.markers.forEach(data => {
      const icon = this.makePinIcon(data.color);
      const lm = L.marker([data.lat, data.lng], { icon, title: data['name-event'] }).addTo(this.map);
      lm.on('click', () => this.markerClicked.emit(data));
      this.leafletMarkers.set(data.id, lm);
    });
  }

  private setCursor(): void {
    if (!this.map) return;
    const container = this.map.getContainer() as HTMLElement;
    container.style.cursor = this.addMode ? 'crosshair' : '';
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
