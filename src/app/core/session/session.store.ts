import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, apiUrl } from '../api/api.config';

export interface PublicUser {
  id: string;
  email: string;
  role: 'CUSTOMER' | 'ADMIN' | 'PRODUCTION_MANAGER' | 'OPERATOR';
  createdAt: string;
}

export type SessionState =
  { status: 'unknown' } | { status: 'anonymous' } | { status: 'authenticated'; user: PublicUser };

interface CsrfResponse {
  csrfToken: string;
}

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly currentCsrfToken = signal<string | null>(null);
  private initialization: Promise<SessionState> | null = null;

  readonly state = signal<SessionState>({ status: 'unknown' });

  csrfToken(): string | null {
    return this.currentCsrfToken();
  }

  initialize(): Promise<SessionState> {
    if (this.state().status !== 'unknown') return Promise.resolve(this.state());
    if (!this.initialization) {
      this.initialization = this.loadSession().finally(() => {
        this.initialization = null;
      });
    }
    return this.initialization;
  }

  async ensureCsrf(): Promise<string> {
    const existing = this.currentCsrfToken();
    if (existing) return existing;
    return this.refreshCsrf();
  }

  async login(email: string, password: string): Promise<PublicUser> {
    await this.ensureCsrf();
    const user = await firstValueFrom(
      this.http.post<PublicUser>(apiUrl(this.apiBaseUrl, 'auth/login'), {
        email,
        password,
      }),
    );
    this.state.set({ status: 'authenticated', user });
    await this.refreshAfterAuthentication();
    return user;
  }

  async register(email: string, password: string): Promise<PublicUser> {
    await this.ensureCsrf();
    const user = await firstValueFrom(
      this.http.post<PublicUser>(apiUrl(this.apiBaseUrl, 'auth/register'), {
        email,
        password,
      }),
    );
    this.state.set({ status: 'authenticated', user });
    await this.refreshAfterAuthentication();
    return user;
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post<void>(apiUrl(this.apiBaseUrl, 'auth/logout'), {}));
    this.currentCsrfToken.set(null);
    this.state.set({ status: 'anonymous' });
  }

  expire(): void {
    this.currentCsrfToken.set(null);
    this.state.set({ status: 'anonymous' });
  }

  private async loadSession(): Promise<SessionState> {
    try {
      await this.refreshCsrf();
      const user = await firstValueFrom(
        this.http.get<PublicUser>(apiUrl(this.apiBaseUrl, 'auth/me')),
      );
      const state: SessionState = { status: 'authenticated', user };
      this.state.set(state);
      return state;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.state.set({ status: 'anonymous' });
      }
      return this.state();
    }
  }

  private async refreshCsrf(): Promise<string> {
    const response = await firstValueFrom(
      this.http.get<CsrfResponse>(apiUrl(this.apiBaseUrl, 'auth/csrf')),
    );
    this.currentCsrfToken.set(response.csrfToken);
    return response.csrfToken;
  }

  private async refreshAfterAuthentication(): Promise<void> {
    try {
      await this.refreshCsrf();
    } catch {
      this.currentCsrfToken.set(null);
    }
  }
}
