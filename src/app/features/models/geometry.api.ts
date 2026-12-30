import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL, apiUrl } from '../../core/api/api.config';
import type { GeometryJob } from './model.types';

@Injectable({ providedIn: 'root' })
export class GeometryApi {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  get(fileId: string): Observable<GeometryJob> {
    return this.http.get<GeometryJob>(
      apiUrl(this.apiBaseUrl, `files/${encodeURIComponent(fileId)}/geometry`),
    );
  }

  previewUrl(fileId: string): string {
    return apiUrl(this.apiBaseUrl, `files/${encodeURIComponent(fileId)}/preview`);
  }
}
