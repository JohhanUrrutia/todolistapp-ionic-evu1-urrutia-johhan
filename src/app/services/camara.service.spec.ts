import { TestBed } from '@angular/core/testing';
import type { CameraPlugin, MediaResult } from '@capacitor/camera';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CamaraService, PERMISO_CAMARA_DENEGADO } from './camara.service';
import { CAMARA } from './plugins';

describe('CamaraService', () => {
  let servicio: CamaraService;
  let camara: {
    checkPermissions: ReturnType<typeof vi.fn>;
    requestPermissions: ReturnType<typeof vi.fn>;
    takePhoto: ReturnType<typeof vi.fn>;
  };

  const foto = 'data:image/jpeg;base64,/9j/AAAA';

  beforeEach(() => {
    camara = {
      checkPermissions: vi.fn().mockResolvedValue({ camera: 'granted', photos: 'granted' }),
      requestPermissions: vi.fn().mockResolvedValue({ camera: 'granted', photos: 'granted' }),
      takePhoto: vi.fn().mockResolvedValue({ webPath: foto, saved: false } as Partial<MediaResult>),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: CAMARA, useValue: camara as unknown as CameraPlugin }],
    });
    servicio = TestBed.inject(CamaraService);
  });

  it('captura una imagen y la devuelve como data URL', async () => {
    await expect(servicio.tomarFoto()).resolves.toBe(foto);
    expect(camara.takePhoto).toHaveBeenCalledWith(expect.objectContaining({ quality: 60 }));
    expect(camara.requestPermissions).not.toHaveBeenCalled();
  });

  it('solicita permiso cuando aún no fue otorgado', async () => {
    camara.checkPermissions.mockResolvedValue({ camera: 'prompt', photos: 'prompt' });
    await servicio.tomarFoto();
    expect(camara.requestPermissions).toHaveBeenCalledWith({ permissions: ['camera'] });
    expect(camara.takePhoto).toHaveBeenCalled();
  });

  it('lanza un error y no abre la cámara si el permiso es denegado', async () => {
    camara.checkPermissions.mockResolvedValue({ camera: 'denied', photos: 'denied' });
    await expect(servicio.tomarFoto()).rejects.toThrow(PERMISO_CAMARA_DENEGADO);
    expect(camara.takePhoto).not.toHaveBeenCalled();
  });

  it('continúa si la plataforma no permite consultar permisos', async () => {
    camara.checkPermissions.mockRejectedValue(new Error('Not implemented on web.'));
    await expect(servicio.tomarFoto()).resolves.toBe(foto);
  });

  it('devuelve null cuando el usuario cancela la captura', async () => {
    camara.takePhoto.mockRejectedValue(new Error('User cancelled photos app'));
    await expect(servicio.tomarFoto()).resolves.toBeNull();
  });

  it('propaga otros errores de la cámara', async () => {
    camara.takePhoto.mockRejectedValue(new Error('Camera unavailable'));
    await expect(servicio.tomarFoto()).rejects.toThrow('Camera unavailable');
  });

  it('convierte una ruta de archivo en data URL', async () => {
    camara.takePhoto.mockResolvedValue({ webPath: 'blob:http://localhost/foto', saved: false });
    const fetchFalso = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ blob: async () => new Blob(['hola'], { type: 'image/jpeg' }) } as Response);
    const resultado = await servicio.tomarFoto();
    expect(fetchFalso).toHaveBeenCalledWith('blob:http://localhost/foto');
    expect(resultado).toMatch(/^data:image\/jpeg;base64,/);
    fetchFalso.mockRestore();
  });

  it('falla si la cámara no entrega ninguna ruta', async () => {
    camara.takePhoto.mockResolvedValue({ saved: false });
    await expect(servicio.tomarFoto()).rejects.toThrow('No se pudo obtener la imagen');
  });
});
