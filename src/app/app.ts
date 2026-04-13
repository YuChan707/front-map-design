import {
  Component, OnInit, signal, computed, PLATFORM_ID, inject,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';

import { MapComponent }          from './components/map/map.component';
import { SidebarComponent }      from './components/sidebar/sidebar.component';
import { DropdownMenuComponent, MenuAction }
                                  from './components/dropdown-menu/dropdown-menu.component';
import { AddMarkerModalComponent } from './components/modal/add-marker-modal.component';
import { FilterPanelComponent }  from './components/filter-panel/filter-panel.component';
import { LocalStorageService }   from './services/local-storage.service';
import { MarkerData }             from './models/marker.model';
import { COLOR_PALETTE }          from './assets/colors';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    MapComponent,
    SidebarComponent,
    DropdownMenuComponent,
    AddMarkerModalComponent,
    FilterPanelComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private platformId = inject(PLATFORM_ID);
  private http       = inject(HttpClient);
  private store      = inject(LocalStorageService);

  /* ---- Core state ---- */
  selectedMarker = signal<MarkerData | null>(null);
  sidebarOpen    = signal(false);
  addMode        = signal(false);
  editMode       = signal(false);
  showAddModal   = signal(false);
  pendingLatLng  = signal<{ lat: number; lng: number } | null>(null);
  editMarker     = signal<MarkerData | null>(null);
  showFirstVisit = signal(false);
  dontShowAgain  = signal(false);
  saveToast      = signal(false);

  /* ---- Filter state ---- */
  showFilterPanel = signal(false);
  filterSearch    = signal('');
  filterTags      = signal<string[]>([]);

  /* ---- Derived ---- */
  canUndo = this.store.canUndo;
  canRedo = this.store.canRedo;

  /** All unique tags collected across every marker */
  allTags = computed(() =>
    [...new Set(this.store.markers().flatMap(m => m.tag))].sort()
  );

  /** Active filter count badge */
  activeFilterCount = computed(() =>
    (this.filterSearch().trim() ? 1 : 0) + this.filterTags().length
  );

  /** Markers visible on the map after applying filters */
  filteredMarkers = computed(() => {
    const q    = this.filterSearch().toLowerCase().trim();
    const tags = this.filterTags();
    return this.store.markers().filter(m => {
      const titleOk = !q    || m['name-event'].toLowerCase().includes(q);
      const tagOk   = !tags.length || tags.every(t => m.tag.includes(t));
      return titleOk && tagOk;
    });
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.store.loadFromStorage();
    this.loadMissingDefaults();
    if (this.store.isFirstVisit()) this.showFirstVisit.set(true);
  }

  private loadMissingDefaults(): void {
    const fileMap: Record<string, string> = {
      'harlem-001':      '/assets/data/harlem-culture.json',
      'flushing-001':    '/assets/data/flushing-chinese-culture.json',
      'coney-001':       '/assets/data/coney-island-russian-culture.json',
      'washheights-001': '/assets/data/washington-heights-dominican-culture.json',
    };
    const missing = this.store.missingDefaultIds();
    if (!missing.length) return;
    forkJoin(missing.map(id => this.http.get<MarkerData>(fileMap[id]))).subscribe({
      next: defaults => this.store.mergeDefaults(defaults),
      error: () => {},
    });
  }

  /* ---- Map events ---- */
  onMarkerClicked(m: MarkerData): void {
    if (this.editMode()) {
      this.editMarker.set(m); this.pendingLatLng.set(null);
      this.showAddModal.set(true);
      return;
    }
    this.selectedMarker.set(m);
    this.sidebarOpen.set(true);
  }

  onMapPointClicked(pos: { lat: number; lng: number }): void {
    if (!this.addMode()) return;
    this.pendingLatLng.set(pos);
    this.editMarker.set(null);
    this.showAddModal.set(true);
    this.addMode.set(false);
  }

  /* ---- Sidebar events ---- */
  onSidebarClosed(): void {
    this.sidebarOpen.set(false);
    setTimeout(() => this.selectedMarker.set(null), 380);
  }

  onEditRequested(m: MarkerData): void {
    this.sidebarOpen.set(false);
    this.editMarker.set(m);
    this.pendingLatLng.set(null);
    this.showAddModal.set(true);
  }

  /* ---- Dropdown actions ---- */
  onMenuAction(action: MenuAction): void {
    switch (action) {
      case 'add':  this.addMode.set(true); this.editMode.set(false); this.sidebarOpen.set(false); break;
      case 'edit': this.editMode.update(v => !v); this.addMode.set(false); break;
      case 'undo': this.store.undo(); break;
      case 'redo': this.store.redo(); break;
      case 'save': this.store.save(); this.flashSaveToast(); break;
    }
  }

  /* ---- Filter events ---- */
  toggleFilterPanel(): void { this.showFilterPanel.update(v => !v); }
  onFilterSearch(q: string): void  { this.filterSearch.set(q); }
  onFilterTags(tags: string[]): void { this.filterTags.set(tags); }
  onFilterClosed(): void { this.showFilterPanel.set(false); }

  /* ---- Modal events ---- */
  onModalSubmitted(marker: MarkerData): void {
    if (this.editMarker()) {
      this.store.updateMarker(marker);
    } else {
      const userCount = this.store.markers().filter(m => m.id.startsWith('user-')).length;
      marker.color = COLOR_PALETTE[userCount % COLOR_PALETTE.length];
      this.store.addMarker(marker);
    }
    this.showAddModal.set(false);
    this.editMarker.set(null);
    this.pendingLatLng.set(null);
  }

  onModalCancelled(): void {
    this.showAddModal.set(false);
    this.editMarker.set(null);
    this.pendingLatLng.set(null);
  }

  /* ---- First visit ---- */
  closeFirstVisit(): void { this.store.markVisited(this.dontShowAgain()); this.showFirstVisit.set(false); }
  toggleDontShow(v: boolean): void { this.dontShowAgain.set(v); }

  private flashSaveToast(): void {
    this.saveToast.set(true);
    setTimeout(() => this.saveToast.set(false), 2200);
  }
}
