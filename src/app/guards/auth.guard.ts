import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { TareasService } from '../services/tareas.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const tareas = inject(TareasService);
  if (!auth.estaAutenticado()) {
    return router.parseUrl('/login');
  }
  await tareas.iniciar(auth.usuario()!.uid, auth.claveDatos!);
  return true;
};

export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.estaAutenticado() ? router.parseUrl('/home') : true;
};
