import { Injectable, inject, signal } from '@angular/core';

import { StorageService } from './storage.service';

interface UsuarioRegistrado {
  usuario: string;
  salt: string;
  hash: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private storage = inject(StorageService);
  private cargado = false;
  readonly usuario = signal<string | null>(null);

  async estaAutenticado(): Promise<boolean> {
    if (!this.cargado) {
      this.usuario.set(await this.storage.obtener<string | null>('sesion', null));
      this.cargado = true;
    }
    return this.usuario() !== null;
  }

  async registrar(usuario: string, clave: string): Promise<void> {
    const nombre = this.normalizar(usuario);
    if (!/^[a-z0-9_-]{3,20}$/.test(nombre)) {
      throw new Error('El usuario debe tener entre 3 y 20 caracteres (letras, números, - o _)');
    }
    if (clave.length < 4) {
      throw new Error('La contraseña debe tener al menos 4 caracteres');
    }
    const usuarios = await this.storage.obtener<UsuarioRegistrado[]>('usuarios', []);
    if (usuarios.some((u) => u.usuario === nombre)) {
      throw new Error('El usuario ya existe');
    }
    const salt = crypto.randomUUID();
    usuarios.push({ usuario: nombre, salt, hash: await this.hash(clave, salt) });
    await this.storage.guardar('usuarios', usuarios);
    await this.abrirSesion(nombre);
  }

  async ingresar(usuario: string, clave: string): Promise<void> {
    const nombre = this.normalizar(usuario);
    const usuarios = await this.storage.obtener<UsuarioRegistrado[]>('usuarios', []);
    const registrado = usuarios.find((u) => u.usuario === nombre);
    if (!registrado || registrado.hash !== (await this.hash(clave, registrado.salt))) {
      throw new Error('Usuario o contraseña incorrectos');
    }
    await this.abrirSesion(nombre);
  }

  async salir(): Promise<void> {
    await this.storage.eliminar('sesion');
    this.usuario.set(null);
  }

  private async abrirSesion(nombre: string): Promise<void> {
    await this.storage.guardar('sesion', nombre);
    this.usuario.set(nombre);
    this.cargado = true;
  }

  private normalizar(usuario: string): string {
    return usuario.trim().toLowerCase();
  }

  private async hash(clave: string, salt: string): Promise<string> {
    const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + clave));
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
}
