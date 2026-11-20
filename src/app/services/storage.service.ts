import { Injectable, inject } from '@angular/core';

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

  async eliminar(clave: string): Promise<void> {
    await this.preferencias.remove({ key: clave });
  }
}
