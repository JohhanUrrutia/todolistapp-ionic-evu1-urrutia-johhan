import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Sesion } from '../models/usuario.model';

interface RespuestaIngreso {
  localId: string;
  email: string;
  idToken: string;
  refreshToken: string;
  expiresIn: string;
}

interface RespuestaRefresco {
  id_token: string;
  refresh_token: string;
  expires_in: string;
}

const MENSAJES: Record<string, string> = {
  EMAIL_EXISTS: 'El correo ya está registrado',
  EMAIL_NOT_FOUND: 'Correo o contraseña incorrectos',
  INVALID_PASSWORD: 'Correo o contraseña incorrectos',
  INVALID_LOGIN_CREDENTIALS: 'Correo o contraseña incorrectos',
  USER_DISABLED: 'La cuenta está deshabilitada',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Demasiados intentos, intenta más tarde',
};

export class ErrorCredenciales extends Error {}

@Injectable({ providedIn: 'root' })
export class FirebaseAuthService {
  private http = inject(HttpClient);
  private apiKey = environment.firebase.apiKey;

  get habilitado(): boolean {
    return this.apiKey.length > 0;
  }

  async registrar(correo: string, clave: string): Promise<{ uid: string; sesion: Sesion }> {
    const r = await this.llamar<RespuestaIngreso>('accounts:signUp', {
      email: correo,
      password: clave,
      returnSecureToken: true,
    });
    await this.llamar('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: r.idToken });
    return { uid: r.localId, sesion: this.sesion(r.idToken, r.refreshToken, r.expiresIn) };
  }

  async ingresar(correo: string, clave: string): Promise<{ uid: string; verificado: boolean; sesion: Sesion }> {
    const r = await this.llamar<RespuestaIngreso>('accounts:signInWithPassword', {
      email: correo,
      password: clave,
      returnSecureToken: true,
    });
    const datos = await this.llamar<{ users: { emailVerified: boolean }[] }>('accounts:lookup', { idToken: r.idToken });
    return {
      uid: r.localId,
      verificado: datos.users[0]?.emailVerified === true,
      sesion: this.sesion(r.idToken, r.refreshToken, r.expiresIn),
    };
  }

  async reenviarVerificacion(idToken: string): Promise<void> {
    await this.llamar('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken });
  }

  async refrescar(refreshToken: string): Promise<Sesion> {
    const r = await firstValueFrom(
      this.http.post<RespuestaRefresco>(`https://securetoken.googleapis.com/v1/token?key=${this.apiKey}`, {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    );
    return this.sesion(r.id_token, r.refresh_token, r.expires_in);
  }

  private sesion(idToken: string, refreshToken: string, expiresIn: string): Sesion {
    return { idToken, refreshToken, expiraEn: Date.now() + (Number(expiresIn) - 60) * 1000 };
  }

  private async llamar<T>(metodo: string, cuerpo: object): Promise<T> {
    try {
      return await firstValueFrom(
        this.http.post<T>(`https://identitytoolkit.googleapis.com/v1/${metodo}?key=${this.apiKey}`, cuerpo),
      );
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status > 0) {
        const codigo = String(e.error?.error?.message ?? '').split(' ')[0];
        throw new ErrorCredenciales(MENSAJES[codigo] ?? 'No se pudo autenticar');
      }
      throw e;
    }
  }
}
