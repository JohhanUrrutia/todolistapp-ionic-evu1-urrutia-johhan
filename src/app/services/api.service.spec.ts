import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Tarea } from '../models/tarea.model';
import { cifrar, derivarClaveDatos } from '../seguridad/cripto';

import { ApiService } from './api.service';
import { AuthService } from './auth.service';

describe('ApiService (seguridad)', () => {
  let api: ApiService;
  let http: HttpTestingController;
  let llave: CryptoKey;

  const tarea: Tarea = {
    id: 't1',
    titulo: 'Visitar cliente',
    descripcion: 'Dirección privada',
    ubicacion: { latitud: -53.16, longitud: -70.91, precision: 5 },
    creadaEn: 1,
    actualizadaEn: 2,
    sincronizada: false,
    origen: 'local',
  };

  const esperar = () => new Promise((r) => setTimeout(r, 0));

  beforeEach(async () => {
    llave = await derivarClaveDatos('clave1234', 'uid-1');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { claveDatos: llave, conectadoFirebase: true, token: async () => 'token-firebase' },
        },
      ],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('envía la tarea cifrada y con el token de Firebase', async () => {
    const promesa = api.guardarRemota('uid-1', tarea);
    await esperar();
    await esperar();
    const solicitud = http.expectOne((r) => r.url.includes('/usuarios/uid-1/tareas/t1.json'));
    expect(solicitud.request.method).toBe('PUT');
    expect(solicitud.request.urlWithParams).toContain('auth=token-firebase');
    const cuerpo = JSON.stringify(solicitud.request.body);
    expect(cuerpo).not.toContain('Visitar cliente');
    expect(cuerpo).not.toContain('-53.16');
    solicitud.flush({});
    await promesa;
  });

  it('descarta registros remotos alterados o suplantados', async () => {
    const promesa = api.obtenerRemotas('uid-1');
    await esperar();
    const valido = await cifrar(llave, tarea);
    const ajeno = await cifrar(await derivarClaveDatos('otra1234', 'uid-2'), tarea);
    http
      .expectOne((r) => r.url.includes('/usuarios/uid-1/tareas.json'))
      .flush({
        t1: { id: 't1', actualizadaEn: 2, datos: valido },
        t2: { id: 't2', actualizadaEn: 2, datos: ajeno },
        t3: { id: 't3', actualizadaEn: 2, datos: valido },
        t4: { id: 't4', actualizadaEn: 2, datos: 'basura' },
      });
    const tareas = await promesa;
    expect(tareas.map((t) => t.id)).toEqual(['t1']);
  });

  it('obtiene datos adicionales de clima y lugar para la ubicación', async () => {
    const promesa = api.obtenerDatosExtra({ latitud: -53.16, longitud: -70.91, precision: 5 });
    http.expectOne((r) => r.url.includes('open-meteo')).flush({ current: { temperature_2m: 7.5, wind_speed_10m: 30 } });
    http.expectOne((r) => r.url.includes('bigdatacloud')).flush({ city: 'Punta Arenas<script>', countryName: 'Chile' });
    await expect(promesa).resolves.toEqual({ temperatura: 7.5, viento: 30, lugar: 'Punta Arenas<script>, Chile' });
  });

  it('tolera que una de las APIs de datos adicionales falle', async () => {
    const promesa = api.obtenerDatosExtra({ latitud: 0, longitud: 0, precision: 5 });
    http.expectOne((r) => r.url.includes('open-meteo')).flush('error', { status: 500, statusText: 'Error' });
    http.expectOne((r) => r.url.includes('bigdatacloud')).flush({ locality: 'Océano' });
    await expect(promesa).resolves.toEqual({ lugar: 'Océano' });
  });
});
