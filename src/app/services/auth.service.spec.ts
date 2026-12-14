import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { PreferencesPlugin } from '@capacitor/preferences';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService, CREDENCIALES_INCORRECTAS, MAX_INTENTOS } from './auth.service';
import { ErrorCredenciales, FirebaseAuthService } from './firebase-auth.service';
import { PREFERENCIAS } from './plugins';

const crearPreferencias = () => {
  const datos = new Map<string, string>();
  return {
    datos,
    plugin: {
      get: async ({ key }: { key: string }) => ({ value: datos.get(key) ?? null }),
      set: async ({ key, value }: { key: string; value: string }) => void datos.set(key, value),
      remove: async ({ key }: { key: string }) => void datos.delete(key),
    } as unknown as PreferencesPlugin,
  };
};

describe('AuthService', () => {
  let auth: AuthService;
  let preferencias: ReturnType<typeof crearPreferencias>;
  let firebase: {
    habilitado: boolean;
    registrar: ReturnType<typeof vi.fn>;
    ingresar: ReturnType<typeof vi.fn>;
    reenviarVerificacion: ReturnType<typeof vi.fn>;
    refrescar: ReturnType<typeof vi.fn>;
  };

  const sesion = { idToken: 'token', refreshToken: 'refresco', expiraEn: Date.now() + 3600000 };

  beforeEach(() => {
    preferencias = crearPreferencias();
    firebase = {
      habilitado: false,
      registrar: vi.fn().mockResolvedValue({ uid: 'uid-firebase', sesion }),
      ingresar: vi.fn().mockResolvedValue({ uid: 'uid-firebase', verificado: true, sesion }),
      reenviarVerificacion: vi.fn().mockResolvedValue(undefined),
      refrescar: vi.fn().mockResolvedValue({ ...sesion, idToken: 'nuevo' }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: PREFERENCIAS, useValue: preferencias.plugin },
        { provide: FirebaseAuthService, useValue: firebase },
      ],
    });
    auth = TestBed.inject(AuthService);
  });

  it('registra un usuario local sin guardar la contraseña en texto plano', async () => {
    await auth.registrar('Ana@Correo.cl', 'clave1234');
    expect(auth.estaAutenticado()).toBe(true);
    expect(auth.usuario()?.correo).toBe('ana@correo.cl');
    expect(auth.claveDatos).toBeInstanceOf(CryptoKey);
    const guardado = [...preferencias.datos.values()].join();
    expect(guardado).not.toContain('clave1234');
    expect(guardado).toContain('hash');
  });

  it('rechaza contraseñas débiles y correos inválidos', async () => {
    await expect(auth.registrar('ana@correo.cl', '1234')).rejects.toThrow('entre 8 y 64');
    await expect(auth.registrar('ana@correo.cl', 'solamenteletras')).rejects.toThrow('letras y números');
    await expect(auth.registrar('no-es-correo', 'clave1234')).rejects.toThrow('Correo inválido');
  });

  it('verifica la contraseña al ingresar', async () => {
    await auth.registrar('ana@correo.cl', 'clave1234');
    auth.salir();
    expect(auth.estaAutenticado()).toBe(false);
    await expect(auth.ingresar('ana@correo.cl', 'otra1234')).rejects.toThrow(CREDENCIALES_INCORRECTAS);
    await auth.ingresar('ana@correo.cl', 'clave1234');
    expect(auth.estaAutenticado()).toBe(true);
  });

  it('permite varios usuarios con identificadores distintos', async () => {
    await auth.registrar('ana@correo.cl', 'clave1234');
    const ana = auth.usuario()!.uid;
    auth.salir();
    await auth.registrar('luis@correo.cl', 'clave5678');
    expect(auth.usuario()!.uid).not.toBe(ana);
    await expect(auth.registrar('ana@correo.cl', 'clave1234')).rejects.toThrow('ya está registrado');
  });

  it('bloquea la cuenta tras varios intentos fallidos', async () => {
    await auth.registrar('ana@correo.cl', 'clave1234');
    auth.salir();
    for (let i = 0; i < MAX_INTENTOS; i++) {
      await expect(auth.ingresar('ana@correo.cl', 'mala1234')).rejects.toThrow(CREDENCIALES_INCORRECTAS);
    }
    await expect(auth.ingresar('ana@correo.cl', 'clave1234')).rejects.toThrow('Demasiados intentos');
  });

  it('con Firebase exige verificar el correo antes de ingresar', async () => {
    firebase.habilitado = true;
    const mensaje = await auth.registrar('ana@correo.cl', 'clave1234');
    expect(mensaje).toContain('Revisa tu correo');
    expect(auth.estaAutenticado()).toBe(false);
    firebase.ingresar.mockResolvedValue({ uid: 'uid-firebase', verificado: false, sesion });
    await expect(auth.ingresar('ana@correo.cl', 'clave1234')).rejects.toThrow('verificar tu correo');
    expect(firebase.reenviarVerificacion).toHaveBeenCalledWith('token');
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('con Firebase entrega un token válido y lo renueva al expirar', async () => {
    firebase.habilitado = true;
    firebase.ingresar.mockResolvedValue({ uid: 'uid-firebase', verificado: true, sesion: { ...sesion, expiraEn: 0 } });
    await auth.ingresar('ana@correo.cl', 'clave1234');
    expect(auth.usuario()?.uid).toBe('uid-firebase');
    await expect(auth.token()).resolves.toBe('nuevo');
  });

  it('cuenta los fallos que informa Firebase', async () => {
    firebase.habilitado = true;
    firebase.ingresar.mockRejectedValue(new ErrorCredenciales(CREDENCIALES_INCORRECTAS));
    for (let i = 0; i < MAX_INTENTOS; i++) {
      await expect(auth.ingresar('ana@correo.cl', 'mala1234')).rejects.toThrow(CREDENCIALES_INCORRECTAS);
    }
    await expect(auth.ingresar('ana@correo.cl', 'clave1234')).rejects.toThrow('Demasiados intentos');
  });

  it('sin conexión valida contra la cuenta guardada en el dispositivo', async () => {
    firebase.habilitado = true;
    await auth.ingresar('ana@correo.cl', 'clave1234');
    auth.salir();
    firebase.ingresar.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    await auth.ingresar('ana@correo.cl', 'clave1234');
    expect(auth.estaAutenticado()).toBe(true);
    expect(auth.conectadoFirebase).toBe(false);
    auth.salir();
    await expect(auth.ingresar('ana@correo.cl', 'mala1234')).rejects.toThrow(CREDENCIALES_INCORRECTAS);
  });
});
