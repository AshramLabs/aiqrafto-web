import { HttpClient, HttpEventType, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map, switchMap, tap } from 'rxjs';
import { API_BASE_URL, apiUrl } from '../../core/api/api.config';
import type { FilePage, ModelMediaType, UploadedFile, UploadResponse } from './model.types';

export interface UploadProgress {
  loaded: number;
  total: number;
}

const MEDIA_TYPES: Record<string, ModelMediaType> = {
  stl: 'model/stl',
  obj: 'model/obj',
  '3mf': 'model/3mf',
  step: 'model/step',
  stp: 'model/step',
};

export function modelMediaType(filename: string): ModelMediaType | null {
  const extension = filename.split('.').at(-1)?.toLowerCase();
  return extension ? (MEDIA_TYPES[extension] ?? null) : null;
}

@Injectable({ providedIn: 'root' })
export class ModelsApi {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  list(): Observable<UploadedFile[]> {
    return this.http
      .get<FilePage>(apiUrl(this.apiBaseUrl, 'files'), {
        params: { page: '1', pageSize: '100' },
      })
      .pipe(
        map((page) =>
          page.items.filter((file) => file.purpose === 'MODEL_SOURCE' && file.status !== 'DELETED'),
        ),
      );
  }

  upload(file: File, onProgress: (progress: UploadProgress) => void): Observable<UploadedFile> {
    const mediaType = modelMediaType(file.name);
    if (!mediaType) throw new Error('Unsupported model file extension');

    return this.http
      .post<UploadResponse>(apiUrl(this.apiBaseUrl, 'files'), {
        purpose: 'MODEL_SOURCE',
        originalFilename: file.name,
        mediaType,
        sizeBytes: file.size,
      })
      .pipe(
        switchMap((created) => {
          const uploadUrl = new URL(created.uploadUrl, this.apiBaseUrl).toString();
          return this.http
            .put<UploadedFile>(uploadUrl, file, {
              headers: new HttpHeaders({
                'Content-Type': 'application/octet-stream',
              }),
              observe: 'events',
              reportProgress: true,
            })
            .pipe(
              tap((event) => {
                if (event.type === HttpEventType.UploadProgress) {
                  onProgress({
                    loaded: event.loaded,
                    total: event.total ?? file.size,
                  });
                }
              }),
              filter(
                (event): event is HttpResponse<UploadedFile> =>
                  event.type === HttpEventType.Response,
              ),
              map((event) => {
                if (!event.body) throw new Error('The upload response was empty');
                return event.body;
              }),
            );
        }),
      );
  }
}
