import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LocaleStore } from '../../core/i18n/locale.store';
import type { Locale, MessageKey } from '../../core/i18n/messages';
import { SessionStore } from '../../core/session/session.store';
import { ModelViewerComponent } from './model-viewer';
import { GeometryApi } from './geometry.api';
import type { GeometryJob, UploadedFile } from './model.types';
import { ModelsApi, modelMediaType } from './models.api';

@Component({
  selector: 'app-model-workspace-page',
  imports: [ModelViewerComponent, RouterLink],
  templateUrl: './model-workspace-page.html',
  styleUrl: './model-workspace-page.scss',
})
export class ModelWorkspacePage {
  private readonly modelsApi = inject(ModelsApi);
  private readonly geometryApi = inject(GeometryApi);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly locale = inject(LocaleStore);
  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly files = signal<UploadedFile[]>([]);
  protected readonly selectedFileId = signal<string | null>(null);
  protected readonly selectedFile = computed(
    () => this.files().find((file) => file.id === this.selectedFileId()) ?? null,
  );
  protected readonly geometry = signal<GeometryJob | null>(null);
  protected readonly loadingFiles = signal(true);
  protected readonly loadingGeometry = signal(false);
  protected readonly upload = signal<{
    filename: string;
    percent: number;
  } | null>(null);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly workspaceError = signal(false);
  protected readonly logoutError = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => this.clearPollTimer());
    void this.loadFiles();
  }

  protected setLocale(locale: Locale): void {
    this.locale.setLocale(locale);
  }

  protected selectFile(file: UploadedFile): void {
    this.clearPollTimer();
    this.selectedFileId.set(file.id);
    this.geometry.set(null);
    this.workspaceError.set(false);
    if (file.status === 'READY') {
      this.loadingGeometry.set(true);
      void this.loadGeometry(file.id, 1000);
    } else {
      this.loadingGeometry.set(false);
    }
  }

  protected async chooseFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.uploadFile(file);
  }

  protected async dropFile(event: DragEvent): Promise<void> {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file) await this.uploadFile(file);
  }

  protected allowDrop(event: DragEvent): void {
    event.preventDefault();
  }

  protected async signOut(): Promise<void> {
    this.logoutError.set(false);
    try {
      await this.session.logout();
      await this.router.navigateByUrl('/login');
    } catch {
      this.logoutError.set(true);
    }
  }

  protected formatFileSize(size: number): string {
    const formatter = new Intl.NumberFormat(this.locale.locale(), {
      maximumFractionDigits: size >= 1_000_000 ? 1 : 0,
    });
    if (size >= 1_000_000_000) return `${formatter.format(size / 1_000_000_000)} GB`;
    if (size >= 1_000_000) return `${formatter.format(size / 1_000_000)} MB`;
    return `${formatter.format(size / 1000)} KB`;
  }

  protected statusKey(file: UploadedFile): MessageKey {
    if (file.status === 'PENDING') return 'pendingUpload';
    if (file.status === 'FAILED') return 'processingFailed';
    return 'ready';
  }

  protected geometryStatusKey(job: GeometryJob | null): MessageKey {
    if (!job) return 'noGeometryReport';
    if (job.status === 'QUEUED') return 'processingQueued';
    if (job.status === 'PROCESSING') return 'processing';
    if (job.status === 'FAILED') return 'processingFailed';
    if (job.report?.status === 'INVALID') return 'invalidGeometry';
    if (job.report?.status === 'NOT_EVALUATED') return 'notEvaluated';
    return 'processed';
  }

  protected warningKey(code: string): MessageKey {
    switch (code) {
      case 'UNITS_UNKNOWN':
        return 'unitsWarning';
      case 'NON_WATERTIGHT_MESH':
        return 'nonWatertight';
      case 'NON_MANIFOLD_EDGES':
        return 'nonManifold';
      case 'EMPTY_GEOMETRY':
        return 'emptyGeometry';
      case 'INVALID_BOUNDS':
        return 'invalidBounds';
      case 'MODEL_PARSE_FAILED':
        return 'parseFailed';
      case 'PREVIEW_EXPORT_FAILED':
        return 'previewExportFailed';
      default:
        return 'notEvaluated';
    }
  }

  protected formatDimension(value: number): string {
    return new Intl.NumberFormat(this.locale.locale(), {
      maximumFractionDigits: 2,
    }).format(value);
  }

  private async loadFiles(): Promise<void> {
    this.loadingFiles.set(true);
    this.workspaceError.set(false);
    try {
      const files = await firstValueFrom(this.modelsApi.list());
      this.files.set(files);
      const current = files.find((file) => file.id === this.selectedFileId());
      const next = current ?? files[0] ?? null;
      if (next && next.id !== this.selectedFileId()) this.selectFile(next);
      else if (next?.status === 'READY' && !this.geometry()) {
        this.selectFile(next);
      } else if (!next) {
        this.selectedFileId.set(null);
        this.geometry.set(null);
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.session.expire();
        await this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      this.workspaceError.set(true);
    } finally {
      this.loadingFiles.set(false);
    }
  }

  private async uploadFile(file: File): Promise<void> {
    this.uploadError.set(null);
    if (!modelMediaType(file.name) || file.size === 0) {
      this.uploadError.set(this.locale.text('unsupportedFile'));
      return;
    }

    this.upload.set({ filename: file.name, percent: 0 });
    try {
      const uploaded = await firstValueFrom(
        this.modelsApi.upload(file, ({ loaded, total }) => {
          this.upload.set({
            filename: file.name,
            percent: Math.min(100, Math.round((loaded / total) * 100)),
          });
        }),
      );
      await this.loadFiles();
      const refreshed = this.files().find((candidate) => candidate.id === uploaded.id) ?? uploaded;
      this.selectFile(refreshed);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.session.expire();
        await this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      this.uploadError.set(this.locale.text('uploadError'));
      await this.loadFiles();
    } finally {
      this.upload.set(null);
    }
  }

  private async loadGeometry(fileId: string, nextDelayMs: number): Promise<void> {
    if (this.selectedFileId() !== fileId) return;
    try {
      const job = await firstValueFrom(this.geometryApi.get(fileId));
      if (this.selectedFileId() !== fileId) return;
      this.geometry.set(job);
      this.loadingGeometry.set(false);
      if (job.status === 'QUEUED' || job.status === 'PROCESSING') {
        this.scheduleGeometryPoll(fileId, nextDelayMs);
      }
    } catch (error) {
      this.loadingGeometry.set(false);
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.session.expire();
        await this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }
      this.workspaceError.set(true);
    }
  }

  private scheduleGeometryPoll(fileId: string, delayMs: number): void {
    this.clearPollTimer();
    const nextDelay = Math.min(15_000, Math.ceil(delayMs * 1.6));
    this.pollTimer = setTimeout(() => {
      void this.loadGeometry(fileId, nextDelay);
    }, delayMs);
  }

  private clearPollTimer(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }
}
