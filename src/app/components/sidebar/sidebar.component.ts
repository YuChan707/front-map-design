import {
  Component, Input, Output, EventEmitter,
  OnChanges, SimpleChanges, inject, signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MarkerData } from '../../models/marker.model';

type VideoKind = 'youtube' | 'vimeo' | 'direct' | 'none';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css',
})
export class SidebarComponent implements OnChanges {
  @Input() marker: MarkerData | null = null;
  @Input() open = false;
  @Output() closed = new EventEmitter<void>();
  @Output() editRequested = new EventEmitter<MarkerData>();

  private sanitizer = inject(DomSanitizer);

  imageError = signal(false);
  videoError = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['marker']) {
      // reset error flags whenever a new marker is selected
      this.imageError.set(false);
      this.videoError.set(false);
    }
  }

  get embedUrl(): SafeResourceUrl | null {
    if (!this.marker?.video) return null;
    const url = this.toEmbedUrl(this.marker.video);
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  }

  get videoKind(): VideoKind {
    const v = this.marker?.video;
    if (!v) return 'none';
    if (/youtube\.com|youtu\.be/.test(v)) return 'youtube';
    if (/vimeo\.com/.test(v))             return 'vimeo';
    return 'direct';
  }

  get directVideoUrl(): SafeResourceUrl | null {
    if (this.videoKind !== 'direct' || !this.marker?.video) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(this.marker.video);
  }

  get formattedDate(): string {
    if (!this.marker?.['date-create']) return '';
    const d = new Date(this.marker['date-create']);
    return isNaN(d.getTime())
      ? this.marker['date-create']
      : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  onImageError(): void  { this.imageError.set(true); }
  onVideoError(): void  { this.videoError.set(true); }
  retryImage(): void    { this.imageError.set(false); }
  retryVideo(): void    { this.videoError.set(false); }

  private toEmbedUrl(raw: string): string | null {
    const yt = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
    if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0`;
    const vimeo = raw.match(/vimeo\.com\/(\d+)/);
    if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
    return null;
  }

  close(): void  { this.closed.emit(); }
  onEdit(): void { if (this.marker) this.editRequested.emit(this.marker); }
}
