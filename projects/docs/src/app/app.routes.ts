import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home').then((m) => m.Home) },
  { path: 'guide', pathMatch: 'full', redirectTo: 'guide/getting-started' },
  {
    path: 'guide/:slug',
    loadComponent: () => import('./pages/guide-page').then((m) => m.GuidePage),
  },
  {
    path: 'differences',
    loadComponent: () => import('./pages/differences').then((m) => m.Differences),
  },
  {
    path: 'operators',
    loadComponent: () => import('./pages/operators-index').then((m) => m.OperatorsIndex),
  },
  {
    path: 'operators/:name',
    loadComponent: () => import('./pages/operator-page').then((m) => m.OperatorPage),
  },
  {
    path: 'playground',
    loadComponent: () => import('./pages/playground').then((m) => m.Playground),
  },
  { path: '**', loadComponent: () => import('./pages/not-found').then((m) => m.NotFound) },
];
