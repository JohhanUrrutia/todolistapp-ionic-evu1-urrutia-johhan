import type { Routes } from '@angular/router';

import { authGuard, invitadoGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'agregar-tarea',
    canActivate: [authGuard],
    loadComponent: () => import('./agregar-tarea/agregar-tarea.page').then((m) => m.AgregarTareaPage),
  },
  {
    path: 'editar-tarea/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./agregar-tarea/agregar-tarea.page').then((m) => m.AgregarTareaPage),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
