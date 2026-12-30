import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore } from './session.store';

export const authGuard: CanActivateFn = async () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  const state = await session.initialize();
  return state.status === 'authenticated' ? true : router.createUrlTree(['/login']);
};
