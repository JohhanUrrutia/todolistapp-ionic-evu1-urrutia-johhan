import { TestBed } from '@angular/core/testing';
import type { GeolocationPlugin } from '@capacitor/geolocation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GeolocalizacionService, PERMISO_UBICACION_DENEGADO } from './geolocalizacion.service';
import { GEOLOCALIZACION } from './plugins';

describe('GeolocalizacionService', () => {
  let servicio: GeolocalizacionService;
  let geo: {
    checkPermissions: ReturnType<typeof vi.fn>;
    requestPermissions: ReturnType<typeof vi.fn>;
    getCurrentPosition: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    geo = {
      checkPermissions: vi.fn().mockResolvedValue({ location: 'granted', coarseLocation: 'granted' }),
      requestPermissions: vi.fn().mockResolvedValue({ location: 'granted', coarseLocation: 'granted' }),
      getCurrentPosition: vi.fn().mockResolvedValue({
        timestamp: Date.now(),
        coords: { latitude: -53.1638, longitude: -70.9171, accuracy: 12 },
      }),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: GEOLOCALIZACION, useValue: geo as unknown as GeolocationPlugin }],
    });
    servicio = TestBed.inject(GeolocalizacionService);
  });

  it('obtiene la ubicación actual del dispositivo', async () => {
    await expect(servicio.obtenerUbicacion()).resolves.toEqual({
      latitud: -53.1638,
      longitud: -70.9171,
      precision: 12,
    });
    expect(geo.getCurrentPosition).toHaveBeenCalledWith(expect.objectContaining({ enableHighAccuracy: true }));
  });

  it('solicita permiso cuando aún no fue otorgado', async () => {
    geo.checkPermissions.mockResolvedValue({ location: 'prompt', coarseLocation: 'prompt' });
    await servicio.obtenerUbicacion();
    expect(geo.requestPermissions).toHaveBeenCalledWith({ permissions: ['location'] });
  });

  it('lanza un error y no consulta el GPS si el permiso es denegado', async () => {
    geo.checkPermissions.mockResolvedValue({ location: 'denied', coarseLocation: 'denied' });
    await expect(servicio.obtenerUbicacion()).rejects.toThrow(PERMISO_UBICACION_DENEGADO);
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('lanza error si el usuario rechaza la solicitud de permiso', async () => {
    geo.checkPermissions.mockResolvedValue({ location: 'prompt', coarseLocation: 'prompt' });
    geo.requestPermissions.mockResolvedValue({ location: 'denied', coarseLocation: 'denied' });
    await expect(servicio.obtenerUbicacion()).rejects.toThrow(PERMISO_UBICACION_DENEGADO);
  });

  it('continúa si la plataforma no permite solicitar permisos', async () => {
    geo.checkPermissions.mockResolvedValue({ location: 'prompt', coarseLocation: 'prompt' });
    geo.requestPermissions.mockRejectedValue(new Error('Not implemented on web.'));
    await expect(servicio.obtenerUbicacion()).resolves.toMatchObject({ latitud: -53.1638 });
  });

  it('propaga el error cuando el GPS no responde', async () => {
    geo.getCurrentPosition.mockRejectedValue(new Error('Timeout expired'));
    await expect(servicio.obtenerUbicacion()).rejects.toThrow('Timeout expired');
  });
});
