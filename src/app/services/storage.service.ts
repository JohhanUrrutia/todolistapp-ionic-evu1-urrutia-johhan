import { Injectable, inject } from '@angular/core';

import { cifrar, descifrar } from '../seguridad/cripto';

import { PREFERENCIAS } from './plugins';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private preferencias = inject(PREFERENCIAS);

  async obtener<T>(clave: string, defecto: T): Promise<T> {
    const { value } = await this.preferencias.get({ key: clave });
    if (value === null) {
      return defecto;
    }
    try {
      return JSON.parse(value) as T;
    } catch {
      return defecto;
    }
  }

  async guardar(clave: string, valor: unknown): Promise<void> {
    await this.preferencias.set({ key: clave, value: JSON.stringify(valor) });
  }

  async obtenerCifrado<T>(clave: string, defecto: T, llave: CryptoKey): Promise<T> {
    const texto = await this.obtener<string | null>(clave, null);
    if (texto === null) {
      return defecto;
    }
    try {
      return await descifrar<T>(llave, texto);
    } catch {
      return defecto;
    }
  }

  async guardarCifrado(clave: string, valor: unknown, llave: CryptoKey): Promise<void> {
    await this.guardar(clave, await cifrar(llave, valor));
  }

  async eliminar(clave: string): Promise<void> {
    await this.preferencias.remove({ key: clave });
  }
}
