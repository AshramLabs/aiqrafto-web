import { InjectionToken, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

declare global {
  interface Window {
    __AIQRAFTO_CONFIG__?: { apiBaseUrl?: string };
  }
}

const LOCAL_API_BASE_URL = 'http://localhost:3000/api/v1';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => {
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    const configuredUrl = isBrowser ? window.__AIQRAFTO_CONFIG__?.apiBaseUrl : undefined;
    return (configuredUrl ?? LOCAL_API_BASE_URL).replace(/\/$/, '');
  },
});

export function apiUrl(baseUrl: string, path: string): string {
  return `${baseUrl}/${path.replace(/^\//, '')}`;
}
