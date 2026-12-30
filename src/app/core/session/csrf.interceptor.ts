import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import { SessionStore } from './session.store';

function isRead(method: string): boolean {
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
}

function isApiRequest(request: HttpRequest<unknown>, baseUrl: string): boolean {
  return request.url.startsWith(baseUrl);
}

export const csrfInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  if (!isApiRequest(request, apiBaseUrl)) return next(request);

  const credentialedRequest = request.clone({ withCredentials: true });
  if (isRead(request.method)) return next(credentialedRequest);

  const session = inject(SessionStore);
  return from(session.ensureCsrf()).pipe(
    switchMap((token) =>
      next(
        credentialedRequest.clone({
          setHeaders: { 'X-CSRF-Token': token },
        }),
      ),
    ),
  );
};
