import { Routes } from '@angular/router';
import { authGuard } from './core/session/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/studio/studio-page').then((module) => module.StudioPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/auth-page').then((module) => module.AuthPage),
    data: { mode: 'login' },
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/auth-page').then((module) => module.AuthPage),
    data: { mode: 'register' },
  },
  {
    path: 'models',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/models/model-workspace-page').then((module) => module.ModelWorkspacePage),
  },
  { path: '**', redirectTo: '' },
];
