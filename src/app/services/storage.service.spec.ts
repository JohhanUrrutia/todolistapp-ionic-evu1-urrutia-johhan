import { TestBed } from '@angular/core/testing';
import type { PreferencesPlugin } from '@capacitor/preferences';
import { beforeEach, describe, expect, it } from 'vitest';

import { derivarClaveDatos } from '../seguridad/cripto';

import { PREFERENCIAS } from './plugins';
import { StorageService } from './storage.service';

describe('StorageService (cifrado)', () => {
  let storage: StorageService;
  let datos: Map<string, string>;
  let llave: CryptoKey;

  beforeEach(async () => {
    datos = new Map();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PREFERENCIAS,
          useValue: {
            get: async ({ key }: { key: string }) => ({ value: datos.get(key) ?? null }),
            set: async ({ key, value }: { key: string; value: string }) => void datos.set(key, value),
            remove: async ({ key }: { key: string }) => void datos.delete(key),
          } as unknown as PreferencesPlugin,
        },
      ],
    });
    storage = TestBed.inject(StorageService);
    llave = await derivarClaveDatos('clave1234', 'uid-1');
  });

  it('guarda las tareas cifradas en el dispositivo', async () => {
    const tareas = [{ titulo: 'Reunión privada', ubicacion: { latitud: -53.16 } }];
    await storage.guardarCifrado('tareas', tareas, llave);
    expect(datos.get('tareas')).not.toContain('Reunión privada');
    expect(datos.get('tareas')).not.toContain('-53.16');
    await expect(storage.obtenerCifrado('tareas', [], llave)).resolves.toEqual(tareas);
  });

  it('no entrega datos con otra llave', async () => {
    await storage.guardarCifrado('tareas', ['secreto'], llave);
    const otra = await derivarClaveDatos('otra1234', 'uid-1');
    await expect(storage.obtenerCifrado('tareas', [], otra)).resolves.toEqual([]);
  });

  it('descarta los datos si fueron alterados', async () => {
    await storage.guardarCifrado('tareas', ['secreto'], llave);
    const alterado = JSON.parse(datos.get('tareas')!) as string;
    datos.set('tareas', JSON.stringify(alterado.slice(0, -4) + 'AAAA'));
    await expect(storage.obtenerCifrado('tareas', [], llave)).resolves.toEqual([]);
  });
});
