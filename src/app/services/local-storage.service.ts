import { Injectable, signal, computed, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MarkerData } from '../models/marker.model';

const STORAGE_KEY = 'culturalMemorial_markers';
const FIRST_VISIT_KEY = 'culturalMemorial_firstVisit';

@Injectable({ providedIn: 'root' })
export class LocalStorageService {
  private platformId = inject(PLATFORM_ID);

  private undoStack: MarkerData[][] = [];
  private redoStack: MarkerData[][] = [];

  markers = signal<MarkerData[]>([]);
  canUndo = computed(() => this.undoStack.length > 0);
  canRedo = computed(() => this.redoStack.length > 0);

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  /** Load markers from localStorage into the signal */
  loadFromStorage(): void {
    if (!this.isBrowser) return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      this.markers.set(stored ? JSON.parse(stored) : []);
    } catch {
      this.markers.set([]);
    }
  }

  /** Persist current signal value to localStorage */
  save(): void {
    if (!this.isBrowser) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.markers()));
  }

  /** Fixed IDs for the 4 default cultural markers */
  private readonly DEFAULT_IDS = ['harlem-001', 'flushing-001', 'coney-001', 'washheights-001'];

  /** Returns which default IDs are absent from the current marker list */
  missingDefaultIds(): string[] {
    const existing = new Set(this.markers().map(m => m.id));
    return this.DEFAULT_IDS.filter(id => !existing.has(id));
  }

  /** Merge default markers that are not already present */
  mergeDefaults(defaults: MarkerData[]): void {
    const existing = new Set(this.markers().map(m => m.id));
    const fresh = defaults.filter(d => !existing.has(d.id));
    if (fresh.length === 0) return;
    this.markers.update(m => [...fresh, ...m]);   // defaults first
    this.save();
  }

  /** Seed with default markers (called only on first visit) */
  seedDefaults(defaults: MarkerData[]): void {
    this.markers.set([...defaults]);
    this.save();
  }

  addMarker(marker: MarkerData): void {
    this.undoStack.push([...this.markers()]);
    this.redoStack = [];
    this.markers.update(m => [...m, marker]);
    this.save();
  }

  updateMarker(updated: MarkerData): void {
    this.undoStack.push([...this.markers()]);
    this.redoStack = [];
    this.markers.update(m => m.map(x => (x.id === updated.id ? updated : x)));
    this.save();
  }

  removeMarker(id: string): void {
    this.undoStack.push([...this.markers()]);
    this.redoStack = [];
    this.markers.update(m => m.filter(x => x.id !== id));
    this.save();
  }

  undo(): void {
    if (this.undoStack.length === 0) return;
    this.redoStack.push([...this.markers()]);
    const prev = this.undoStack.pop()!;
    this.markers.set(prev);
    this.save();
  }

  redo(): void {
    if (this.redoStack.length === 0) return;
    this.undoStack.push([...this.markers()]);
    const next = this.redoStack.pop()!;
    this.markers.set(next);
    this.save();
  }

  isFirstVisit(): boolean {
    if (!this.isBrowser) return false;
    return !localStorage.getItem(FIRST_VISIT_KEY);
  }

  markVisited(dontShowAgain: boolean): void {
    if (!this.isBrowser) return;
    if (dontShowAgain) {
      localStorage.setItem(FIRST_VISIT_KEY, 'true');
    }
  }
}
