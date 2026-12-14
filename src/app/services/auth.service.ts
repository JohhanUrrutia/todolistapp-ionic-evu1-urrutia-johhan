import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

import type { Sesion, Usuario } from '../models/usuario.model';
import { compararSeguro, derivarClaveDatos, generarSalt, hashClave } from '../seguridad/cripto';
import { validarClave, validarCorreo } from '../seguridad/validaciones';

import { ErrorCredenciales, FirebaseAuthService } from './firebase-auth.service';
import { StorageService } from './storage.service';

interface Cuenta {
  uid: string;
  correo: string;
  salt: string;
  hash: string;
  verificado: boolean;
}

interface Intento {
  fallos: number;
  hasta: number;
}

export const MAX_INTENTOS = 5;
export const BLOQUEO_MS = 5 * 60 * 1000;
export const CREDENCIALES_INCORRECTAS = 'Correo o contraseña incorrectos';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private storage = inject(StorageService);
  private firebase = inject(FirebaseAuthService);
  private llave: CryptoKey | null = null;
  private sesion: Sesion | null = null;
  readonly usuario = signal<Usuario | null>(null);

  get claveDatos(): CryptoKey | null {
    return this.llave;
  }

  get conectadoFirebase(): boolean {
    return this.sesion !== null;
  }

  estaAutenticado(): boolean {
    return this.usuario() !== null && this.llave !== null;
  }

  async registrar(correo: string, clave: string): Promise<string> {
    const email = this.normalizar(correo);
    const error = validarCorreo(email) ?? validarClave(clave);
    if (error) {
      throw new Error(error);
    }
    if (this.firebase.habilitado) {
      const { uid } = await this.firebase.registrar(email, clave);
      await this.guardarCuenta(email, clave, uid, false);
      return 'Cuenta creada. Revisa tu correo para verificarla y luego ingresa';
    }
    if ((await this.cuentas()).some((c) => c.correo === email)) {
      throw new Error('El correo ya está registrado');
    }
    const cuenta = await this.guardarCuenta(email, clave, crypto.randomUUID(), true);
    await this.abrir(cuenta, clave);
    return '';
  }

  async ingresar(correo: string, clave: string): Promise<void> {
    const email = this.normalizar(correo);
    await this.verificarBloqueo(email);
    if (this.firebase.habilitado) {
      try {
        const r = await this.firebase.ingresar(email, clave);
        if (!r.verificado) {
          await this.firebase.reenviarVerificacion(r.sesion.idToken);
          throw new Error('Debes verificar tu correo, te reenviamos el enlace');
        }
        await this.limpiarIntentos(email);
        const cuenta = await this.guardarCuenta(email, clave, r.uid, true);
        this.sesion = r.sesion;
        return this.abrir(cuenta, clave);
      } catch (e) {
        if (e instanceof ErrorCredenciales) {
          await this.registrarFallo(email);
          throw e;
        }
        if (!(e instanceof HttpErrorResponse)) {
          throw e;
        }
      }
    }
    const cuenta = (await this.cuentas()).find((c) => c.correo === email);
    if (!cuenta || !compararSeguro(cuenta.hash, await hashClave(clave, cuenta.salt))) {
      await this.registrarFallo(email);
      throw new Error(CREDENCIALES_INCORRECTAS);
    }
    if (!cuenta.verificado) {
      throw new Error('Debes verificar tu correo antes de ingresar');
    }
    await this.limpiarIntentos(email);
    await this.abrir(cuenta, clave);
  }

  async token(): Promise<string | null> {
    if (!this.sesion) {
      return null;
    }
    if (Date.now() >= this.sesion.expiraEn) {
      try {
        this.sesion = await this.firebase.refrescar(this.sesion.refreshToken);
      } catch {
        return null;
      }
    }
    return this.sesion.idToken;
  }

  salir(): void {
    this.llave = null;
    this.sesion = null;
    this.usuario.set(null);
  }

  private async abrir(cuenta: Cuenta, clave: string): Promise<void> {
    this.llave = await derivarClaveDatos(clave, cuenta.uid);
    this.usuario.set({ uid: cuenta.uid, correo: cuenta.correo, verificado: cuenta.verificado });
  }

  private async cuentas(): Promise<Cuenta[]> {
    return this.storage.obtener<Cuenta[]>('cuentas', []);
  }

  private async guardarCuenta(correo: string, clave: string, uid: string, verificado: boolean): Promise<Cuenta> {
    const salt = generarSalt();
    const cuenta: Cuenta = { uid, correo, salt, hash: await hashClave(clave, salt), verificado };
    const otras = (await this.cuentas()).filter((c) => c.correo !== correo);
    await this.storage.guardar('cuentas', [...otras, cuenta]);
    return cuenta;
  }

  private async verificarBloqueo(correo: string): Promise<void> {
    const intento = (await this.storage.obtener<Record<string, Intento>>('intentos', {}))[correo];
    if (intento && intento.hasta > Date.now()) {
      const minutos = Math.ceil((intento.hasta - Date.now()) / 60000);
      throw new Error(`Demasiados intentos fallidos, espera ${minutos} min`);
    }
  }

  private async registrarFallo(correo: string): Promise<void> {
    const intentos = await this.storage.obtener<Record<string, Intento>>('intentos', {});
    const fallos = (intentos[correo]?.fallos ?? 0) + 1;
    intentos[correo] = fallos >= MAX_INTENTOS ? { fallos: 0, hasta: Date.now() + BLOQUEO_MS } : { fallos, hasta: 0 };
    await this.storage.guardar('intentos', intentos);
  }

  private async limpiarIntentos(correo: string): Promise<void> {
    const intentos = await this.storage.obtener<Record<string, Intento>>('intentos', {});
    delete intentos[correo];
    await this.storage.guardar('intentos', intentos);
  }

  private normalizar(correo: string): string {
    return correo.trim().toLowerCase();
  }
}
