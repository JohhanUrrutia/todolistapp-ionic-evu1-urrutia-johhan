import { TestBed } from '@angular/core/testing';
import type { NetworkPlugin } from '@capacitor/network';
import type { PreferencesPlugin } from '@capacitor/preferences';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { derivarClaveDatos } from '../seguridad/cripto';

import { ApiService } from './api.service';
import { PREFERENCIAS, RED } from './plugins';
import { TareasService } from './tareas.service';

describe('TareasService', () => {
  let servicio: TareasService;
  let datos: Map<string, string>;
  let llave: CryptoKey;
  const api = {
    remotoHabilitado: false,
    importarTareas: vi.fn(),
    obtenerDatosExtra: vi.fn(),
  };
  const ubicacion = { latitud: -53.16, longitud: -70.91, precision: 8 };

  beforeEach(async () => {
    datos = new Map();
    api.importarTareas.mockReset();
    api.obtenerDatosExtra.mockReset().mockResolvedValue({ lugar: 'Punta Arenas, Chile', temperatura: 8 });
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: api },
        {
          provide: PREFERENCIAS,
          useValue: {
            get: async ({ key }: { key: string }) => ({ value: datos.get(key) ?? null }),
            set: async ({ key, value }: { key: string; value: string }) => void datos.set(key, value),
            remove: async ({ key }: { key: string }) => void datos.delete(key),
          } as unknown as PreferencesPlugin,
        },
        {
          provide: RED,
          useValue: {
            getStatus: async () => ({ connected: true, connectionType: 'wifi' }),
            addListener: async () => ({ remove: async () => undefined }),
          } as unknown as NetworkPlugin,
        },
      ],
    });
    servicio = TestBed.inject(TareasService);
    llave = await derivarClaveDatos('clave1234', 'uid-1');
    await servicio.iniciar('uid-1', llave);
  });

  it('guarda las tareas cifradas y las recupera al volver a iniciar', async () => {
    await servicio.agregar({ titulo: 'Tarea secreta', descripcion: 'detalle', ubicacion });
    expect(datos.get('tareas_uid-1')).not.toContain('Tarea secreta');
    await servicio.detener();
    await servicio.iniciar('uid-1', llave);
    expect(servicio.tareas()[0].titulo).toBe('Tarea secreta');
  });

  it('mantiene separadas las tareas de cada usuario', async () => {
    await servicio.agregar({ titulo: 'De uid-1', descripcion: '' });
    await servicio.iniciar('uid-2', await derivarClaveDatos('clave5678', 'uid-2'));
    expect(servicio.tareas()).toEqual([]);
  });

  it('agrega datos adicionales según la ubicación de la tarea', async () => {
    const tarea = await servicio.agregar({ titulo: 'Con GPS', descripcion: '', ubicacion });
    await vi.waitFor(() => expect(servicio.obtener(tarea.id)?.extra?.lugar).toBe('Punta Arenas, Chile'));
    expect(api.obtenerDatosExtra).toHaveBeenCalledWith(ubicacion);
  });

  it('limpia los datos maliciosos o inválidos antes de guardarlos', async () => {
    const tarea = await servicio.agregar({
      titulo: `  ${'x'.repeat(300)}  `,
      descripcion: 'ok\u0000',
      foto: 'javascript:alert(1)',
      ubicacion: { latitud: 999, longitud: 0, precision: 1 },
    });
    expect(tarea.titulo.length).toBe(100);
    expect(tarea.descripcion).toBe('ok');
    expect(tarea.foto).toBeUndefined();
    expect(tarea.ubicacion).toBeUndefined();
  });

  it('importa tareas de la API externa sin duplicarlas', async () => {
    api.importarTareas.mockResolvedValue([
      { titulo: 'Importada', descripcion: 'Pendiente' },
      { titulo: 'Importada', descripcion: 'Pendiente' },
    ]);
    await expect(servicio.importar(2)).resolves.toBe(2);
    await expect(servicio.importar(2)).resolves.toBe(0);
    expect(servicio.tareas().every((t) => t.origen === 'api')).toBe(true);
  });
});
