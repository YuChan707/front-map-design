import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { getApp } from 'firebase/app';

export interface UploadState {
  progress: number;   // 0–100
  url?: string;       // set when complete
  error?: string;     // set on failure
}

@Injectable({ providedIn: 'root' })
export class FirebaseStorageService {
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Upload a file to Firebase Storage.
   * @param file   The File object from an <input type="file">
   * @param path   Storage path, e.g. "memorials/user-123/image.jpg"
   * @returns Observable that emits progress updates and final URL
   */
  upload(file: File, path: string): Observable<UploadState> {
    return new Observable(observer => {
      if (!isPlatformBrowser(this.platformId)) {
        observer.error({ error: 'Upload is only available in the browser.' });
        return;
      }

      try {
        const storage = getStorage(getApp());
        const storageRef = ref(storage, path);
        const task = uploadBytesResumable(storageRef, file);

        task.on(
          'state_changed',
          snapshot => {
            const progress = Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100
            );
            observer.next({ progress });
          },
          err => {
            observer.next({ progress: 0, error: this.friendlyError(err.code) });
            observer.complete();
          },
          async () => {
            const url = await getDownloadURL(task.snapshot.ref);
            observer.next({ progress: 100, url });
            observer.complete();
          }
        );

        // Allow unsubscribe to cancel the upload
        return () => task.cancel();
      } catch (err: any) {
        observer.next({ progress: 0, error: err?.message ?? 'Firebase Storage not initialized.' });
        observer.complete();
        return;
      }
    });
  }

  /** Build a deterministic storage path for a memorial asset */
  buildPath(markerId: string, kind: 'image' | 'video', fileName: string): string {
    const ext = fileName.split('.').pop() ?? 'bin';
    return `memorials/${markerId}/${kind}.${ext}`;
  }

  private friendlyError(code: string): string {
    const map: Record<string, string> = {
      'storage/unauthorized':    'Permission denied. Check your Firebase Storage rules.',
      'storage/canceled':        'Upload cancelled.',
      'storage/unknown':         'Unknown error. Check your Firebase config.',
      'storage/object-not-found':'File not found in storage.',
      'storage/quota-exceeded':  'Storage quota exceeded.',
    };
    return map[code] ?? `Upload failed (${code})`;
  }
}
