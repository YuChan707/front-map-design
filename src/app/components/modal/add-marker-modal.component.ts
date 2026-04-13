import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  signal,
  inject,
  ViewChild,
  ElementRef,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { MarkerData, AddMarkerForm } from '../../models/marker.model';
import { COLOR_PALETTE } from '../../assets/colors';
import { FirebaseStorageService, UploadState } from '../../services/firebase-storage.service';

type MediaMode = 'url' | 'upload';

@Component({
  selector: 'app-add-marker-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-marker-modal.component.html',
  styleUrl: './add-marker-modal.component.css',
})
export class AddMarkerModalComponent implements OnChanges {
  @Input() editMarker: MarkerData | null = null;
  @Input() pendingLatLng: { lat: number; lng: number } | null = null;
  @Input() open = false;

  @Output() submitted = new EventEmitter<MarkerData>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('imageInput') imageInput!: ElementRef<HTMLInputElement>;
  @ViewChild('videoInput') videoInput!: ElementRef<HTMLInputElement>;

  private storage = inject(FirebaseStorageService);
  private platformId = inject(PLATFORM_ID);
  private imageSub?: Subscription;
  private videoSub?: Subscription;

  colorPalette = COLOR_PALETTE;

  form: AddMarkerForm = this.emptyForm();
  selectedColor = signal(COLOR_PALETTE[0]);

  // Tab state
  imageMode = signal<MediaMode>('url');
  videoMode = signal<MediaMode>('url');

  // Upload state
  imageUpload = signal<UploadState | null>(null);
  videoUpload = signal<UploadState | null>(null);

  // Copy-link feedback
  imageCopied = signal(false);
  videoCopied = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      if (this.editMarker) {
        this.form = {
          'name-event': this.editMarker['name-event'],
          description:  this.editMarker.description,
          image:        this.editMarker.image,
          video:        this.editMarker.video,
          label:        this.editMarker.label,
          tag:          this.editMarker.tag.join(', '),
        };
        this.selectedColor.set(this.editMarker.color);
      } else {
        this.resetForm();
      }
    }
  }

  // ---- Tab switching ----

  setImageMode(m: MediaMode): void {
    this.imageMode.set(m);
    if (m === 'url') {
      this.imageSub?.unsubscribe();
      this.imageUpload.set(null);
    }
  }

  setVideoMode(m: MediaMode): void {
    this.videoMode.set(m);
    if (m === 'url') {
      this.videoSub?.unsubscribe();
      this.videoUpload.set(null);
    }
  }

  // ---- File selection ----

  triggerImagePicker(): void  { this.imageInput?.nativeElement.click(); }
  triggerVideoPicker(): void  { this.videoInput?.nativeElement.click(); }

  onImageFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.imageUpload.set({ progress: 0 });
    const path = this.storage.buildPath(
      this.editMarker?.id ?? `user-${Date.now()}`, 'image', file.name
    );
    this.imageSub = this.storage.upload(file, path).subscribe(state => {
      this.imageUpload.set(state);
      if (state.url) this.form.image = state.url;
    });
  }

  onVideoFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.videoUpload.set({ progress: 0 });
    const path = this.storage.buildPath(
      this.editMarker?.id ?? `user-${Date.now()}`, 'video', file.name
    );
    this.videoSub = this.storage.upload(file, path).subscribe(state => {
      this.videoUpload.set(state);
      if (state.url) this.form.video = state.url;
    });
  }

  // ---- Copy share link ----

  copyImageLink(): void  { this.copyLink(this.form.image,  this.imageCopied); }
  copyVideoLink(): void  { this.copyLink(this.form.video,  this.videoCopied); }

  private copyLink(url: string, flag: ReturnType<typeof signal<boolean>>): void {
    if (!url || !isPlatformBrowser(this.platformId)) return;
    navigator.clipboard.writeText(url).then(() => {
      flag.set(true);
      setTimeout(() => flag.set(false), 2000);
    });
  }

  // ---- Upload guard ----

  get isUploading(): boolean {
    const inFlight = (s: UploadState | null) => !!s && !s.url && !s.error;
    return inFlight(this.imageUpload()) || inFlight(this.videoUpload());
  }

  // ---- Submit / Cancel ----

  pickColor(c: string): void { this.selectedColor.set(c); }

  submit(): void {
    if (!this.form['name-event'].trim() || this.isUploading) return;
    const tags = this.form.tag.split(',').map(t => t.trim()).filter(Boolean);
    const marker: MarkerData = {
      id:           this.editMarker?.id ?? `user-${Date.now()}`,
      'date-create': this.editMarker?.['date-create'] ?? new Date().toISOString().slice(0, 10),
      'name-event': this.form['name-event'].trim(),
      description:  this.form.description.trim(),
      image:        this.form.image.trim(),
      video:        this.form.video.trim(),
      'share-event': true,
      label:        this.form.label.trim() || this.form['name-event'].trim(),
      tag:          tags,
      lat:          this.editMarker?.lat ?? this.pendingLatLng?.lat ?? 40.7128,
      lng:          this.editMarker?.lng ?? this.pendingLatLng?.lng ?? -74.006,
      color:        this.selectedColor(),
    };
    this.submitted.emit(marker);
    this.resetForm();
  }

  cancel(): void {
    this.resetForm();
    this.cancelled.emit();
  }

  private resetForm(): void {
    this.imageSub?.unsubscribe();
    this.videoSub?.unsubscribe();
    this.form = this.emptyForm();
    this.selectedColor.set(COLOR_PALETTE[0]);
    this.imageMode.set('url');
    this.videoMode.set('url');
    this.imageUpload.set(null);
    this.videoUpload.set(null);
  }

  private emptyForm(): AddMarkerForm {
    return { 'name-event': '', description: '', image: '', video: '', label: '', tag: '' };
  }
}
