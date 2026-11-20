import { provideHttpClient } from '@angular/common/http';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CamaraService } from '../services/camara.service';
import { GeolocalizacionService } from '../services/geolocalizacion.service';

import { AgregarTareaPage } from './agregar-tarea.page';

describe('AgregarTareaPage', () => {
  let fixture: ComponentFixture<AgregarTareaPage>;
  let pagina: AgregarTareaPage;
  const camara = { tomarFoto: vi.fn() };
  const geo = { obtenerUbicacion: vi.fn() };
  const ubicacion = { latitud: -53.16, longitud: -70.91, precision: 10 };

  beforeEach(() => {
    camara.tomarFoto.mockReset().mockResolvedValue('data:image/jpeg;base64,AAAA');
    geo.obtenerUbicacion.mockReset().mockResolvedValue(ubicacion);
    TestBed.configureTestingModule({
      imports: [AgregarTareaPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: CamaraService, useValue: camara },
        { provide: GeolocalizacionService, useValue: geo },
      ],
    });
    fixture = TestBed.createComponent(AgregarTareaPage);
    pagina = fixture.componentInstance;
  });

  it('registra la ubicación al crear una tarea nueva', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(geo.obtenerUbicacion).toHaveBeenCalled();
    expect(pagina.ubicacion).toEqual(ubicacion);
  });

  it('muestra el error cuando no se puede obtener la ubicación', async () => {
    geo.obtenerUbicacion.mockRejectedValue(new Error('Permiso de ubicación denegado'));
    await pagina.obtenerUbicacion();
    expect(pagina.ubicacion).toBeUndefined();
    expect(pagina.errorUbicacion).toBe('Permiso de ubicación denegado');
    expect(pagina.obteniendoUbicacion).toBe(false);
  });

  it('adjunta la foto capturada a la tarea', async () => {
    await pagina.tomarFoto();
    expect(pagina.foto).toBe('data:image/jpeg;base64,AAAA');
  });

  it('mantiene la foto anterior si se cancela la captura', async () => {
    pagina.foto = 'data:image/jpeg;base64,PREVIA';
    camara.tomarFoto.mockResolvedValue(null);
    await pagina.tomarFoto();
    expect(pagina.foto).toBe('data:image/jpeg;base64,PREVIA');
  });
});
