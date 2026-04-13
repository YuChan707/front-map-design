import {
  Component, Input, Output, EventEmitter,
  OnChanges, SimpleChanges, signal, computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-filter-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './filter-panel.component.html',
  styleUrl: './filter-panel.component.css',
})
export class FilterPanelComponent implements OnChanges {
  @Input() open = false;
  @Input() allTags: string[] = [];

  @Output() searchChanged = new EventEmitter<string>();
  @Output() tagsChanged   = new EventEmitter<string[]>();
  @Output() closed        = new EventEmitter<void>();

  searchQuery = signal('');
  activeTags  = signal<string[]>([]);

  activeCount = computed(() =>
    (this.searchQuery().trim() ? 1 : 0) + this.activeTags().length
  );

  ngOnChanges(changes: SimpleChanges): void {
    // reset when panel is closed from outside
    if (changes['open'] && !this.open) this.clearAll();
  }

  onSearch(q: string): void {
    this.searchQuery.set(q);
    this.searchChanged.emit(q);
  }

  toggleTag(tag: string): void {
    this.activeTags.update(t =>
      t.includes(tag) ? t.filter(x => x !== tag) : [...t, tag]
    );
    this.tagsChanged.emit(this.activeTags());
  }

  isActive(tag: string): boolean {
    return this.activeTags().includes(tag);
  }

  clearAll(): void {
    this.searchQuery.set('');
    this.activeTags.set([]);
    this.searchChanged.emit('');
    this.tagsChanged.emit([]);
  }

  close(): void { this.closed.emit(); }
}
